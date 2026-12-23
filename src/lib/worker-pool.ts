import { compressImage } from "@/lib/compression-engine";
import {
  CompressionSettings,
  CropSettings,
  WorkerCompressPayload,
  WorkerDoneMessage,
  WorkerOutboundMessage,
} from "@/types/image";

export interface PoolTaskResult {
  blob: Blob;
  size: number;
  width: number;
  height: number;
  format: string;
  qualityUsed: number;
  iterations: number;
  targetBytes: number | null;
  targetStatus: WorkerDoneMessage["targetStatus"];
  reductionPercent: number;
  keptOriginal: boolean;
  note?: string;
}

export interface PoolTask {
  id: string;
  file: File;
  settings: CompressionSettings;
  crop: CropSettings | null;
  resolvedFormat: "image/webp" | "image/jpeg" | "image/png";
  onProgress: (progress: number, stageText: string) => void;
  onComplete: (result: PoolTaskResult) => void;
  onError: (error: string) => void;
}

function canUseWorkers(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof Worker !== "undefined" &&
    typeof OffscreenCanvas !== "undefined"
  );
}

export class CompressionWorkerPool {
  private readonly concurrency: number;
  private queue: PoolTask[] = [];
  private activeCount = 0;
  private workers: Worker[] = [];
  private idleWorkers: Worker[] = [];
  private cancelled = false;
  private activeTaskHandlers = new Map<
    string,
    { task: PoolTask; worker: Worker | null }
  >();

  constructor(concurrency?: number) {
    const hw = typeof navigator !== "undefined" ? navigator.hardwareConcurrency || 4 : 2;
    this.concurrency = concurrency ?? Math.max(1, Math.min(4, Math.floor(hw / 2)));
  }

  public start(tasks: PoolTask[]): void {
    this.cancelled = false;
    this.queue = [...tasks];
    this.drain();
  }

  public cancel(): void {
    this.cancelled = true;
    this.queue = [];
    for (const worker of this.workers) {
      worker.terminate();
    }
    this.workers = [];
    this.idleWorkers = [];
    this.activeTaskHandlers.clear();
    this.activeCount = 0;
  }

  public terminate(): void {
    this.cancel();
  }

  private createWorker(): Worker {
    const worker = new Worker(
      new URL("../workers/compression.worker.ts", import.meta.url),
      { type: "module" }
    );
    this.workers.push(worker);
    return worker;
  }

  private drain(): void {
    if (this.cancelled) return;
    while (this.activeCount < this.concurrency && this.queue.length > 0) {
      const task = this.queue.shift()!;
      this.activeCount++;
      if (canUseWorkers()) {
        this.runInWorker(task);
      } else {
        this.runOnMainThread(task);
      }
    }
  }

  private runInWorker(task: PoolTask): void {
    let worker: Worker;
    try {
      worker = this.idleWorkers.pop() ?? this.createWorker();
    } catch {
      this.runOnMainThread(task);
      return;
    }

    this.activeTaskHandlers.set(task.id, { task, worker });

    const cleanup = () => {
      this.activeTaskHandlers.delete(task.id);
      this.activeCount = Math.max(0, this.activeCount - 1);
      if (!this.cancelled) {
        this.idleWorkers.push(worker);
        this.drain();
      }
    };

    worker.onmessage = (event: MessageEvent<WorkerOutboundMessage>) => {
      if (this.cancelled) return;
      const msg = event.data;
      if (msg.id !== task.id) return;

      if (msg.type === "progress") {
        task.onProgress(msg.progress, msg.stageText);
      } else if (msg.type === "done") {
        const blob = new Blob([msg.buffer], { type: msg.format });
        cleanup();
        task.onComplete({
          blob,
          size: msg.size,
          width: msg.width,
          height: msg.height,
          format: msg.format,
          qualityUsed: msg.qualityUsed,
          iterations: msg.iterations,
          targetBytes: msg.targetBytes,
          targetStatus: msg.targetStatus,
          reductionPercent: msg.reductionPercent,
          keptOriginal: msg.keptOriginal,
          note: msg.note,
        });
      } else if (msg.type === "error") {
        cleanup();
        task.onError(msg.error);
      }
    };

    worker.onerror = () => {
      if (this.cancelled) return;
      this.activeTaskHandlers.delete(task.id);
      this.workers = this.workers.filter((w) => w !== worker);
      worker.terminate();
      // Fallback to main thread on worker error
      this.runOnMainThread(task);
    };

    const payload: WorkerCompressPayload = {
      id: task.id,
      file: task.file,
      settings: task.settings,
      crop: task.crop,
      resolvedFormat: task.resolvedFormat,
    };
    worker.postMessage(payload);
  }

  private async runOnMainThread(task: PoolTask): Promise<void> {
    this.activeTaskHandlers.set(task.id, { task, worker: null });
    try {
      const result = await compressImage(
        task.file,
        task.settings,
        task.crop,
        task.resolvedFormat,
        task.onProgress
      );
      if (this.cancelled) return;
      this.activeTaskHandlers.delete(task.id);
      this.activeCount = Math.max(0, this.activeCount - 1);
      task.onComplete(result);
      this.drain();
    } catch (err) {
      if (this.cancelled) return;
      this.activeTaskHandlers.delete(task.id);
      this.activeCount = Math.max(0, this.activeCount - 1);
      task.onError(err instanceof Error ? err.message : "Compression failed");
      this.drain();
    }
  }
}
