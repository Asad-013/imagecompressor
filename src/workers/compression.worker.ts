/// <reference lib="webworker" />
import { compressImage } from "@/lib/compression-engine";
import { WorkerCompressPayload, WorkerOutboundMessage } from "@/types/image";

const ctx = self as unknown as DedicatedWorkerGlobalScope;

ctx.onmessage = async (event: MessageEvent<WorkerCompressPayload>) => {
  const { id, file, settings, crop, resolvedFormat } = event.data;

  try {
    const result = await compressImage(
      file,
      settings,
      crop,
      resolvedFormat,
      (progress, stageText) => {
        const msg: WorkerOutboundMessage = {
          type: "progress",
          id,
          progress,
          stageText,
        };
        ctx.postMessage(msg);
      }
    );

    const buffer = await result.blob.arrayBuffer();
    const doneMsg: WorkerOutboundMessage = {
      type: "done",
      id,
      buffer,
      size: result.size,
      width: result.width,
      height: result.height,
      format: result.format,
      qualityUsed: result.qualityUsed,
      iterations: result.iterations,
      targetBytes: result.targetBytes,
      targetStatus: result.targetStatus,
      reductionPercent: result.reductionPercent,
      keptOriginal: result.keptOriginal,
      note: result.note,
    };
    ctx.postMessage(doneMsg, [buffer]);
  } catch (err) {
    const errorMsg: WorkerOutboundMessage = {
      type: "error",
      id,
      error: err instanceof Error ? err.message : "Unknown compression error",
    };
    ctx.postMessage(errorMsg);
  }
};
