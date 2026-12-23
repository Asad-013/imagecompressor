"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import JSZip from "jszip";
import {
  CheckSquare,
  Download,
  FileArchive,
  Gauge,
  Layers,
  Loader2,
  Play,
  RefreshCw,
  ShieldCheck,
  Square,
  StopCircle,
  Zap,
} from "lucide-react";
import { CompareModal } from "@/components/CompareModal";
import { CropModal } from "@/components/CropModal";
import { DropZone } from "@/components/DropZone";
import { Header } from "@/components/Header";
import { ImageCard } from "@/components/ImageCard";
import { ResultsDashboard } from "@/components/ResultsDashboard";
import { SettingsPanel } from "@/components/SettingsPanel";
import { DEFAULT_SETTINGS, STORAGE_KEY } from "@/lib/constants";
import {
  buildOutputFilename,
  downloadBlob,
  formatBytes,
  generateCsvReport,
  getImageDimensions,
  isSupportedImageFile,
  makeUniqueFilename,
  resolveOutputFormat,
} from "@/lib/utils";
import { CompressionWorkerPool, PoolTask } from "@/lib/worker-pool";
import {
  BatchStats,
  CompressionSettings,
  CropSettings,
  FilterOption,
  ImageItem,
  SortOption,
} from "@/types/image";

export function PixelShrinkApp() {
  const [darkMode, setDarkMode] = useState(false);
  const [settings, setSettings] = useState<CompressionSettings>(DEFAULT_SETTINGS);
  const [items, setItems] = useState<ImageItem[]>([]);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isZipping, setIsZipping] = useState(false);
  const [sortBy, setSortBy] = useState<SortOption>("name");
  const [filterBy, setFilterBy] = useState<FilterOption>("all");
  const [croppingItem, setCroppingItem] = useState<ImageItem | null>(null);
  const [comparingItem, setComparingItem] = useState<ImageItem | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const poolRef = useRef<CompressionWorkerPool | null>(null);
  const itemsRef = useRef<ImageItem[]>([]);
  itemsRef.current = items;

  // Load saved settings from localStorage
  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as Partial<CompressionSettings>;
        setSettings((prev) => ({ ...prev, ...parsed }));
      }
      const savedTheme = localStorage.getItem("pixelshrink_theme");
      if (savedTheme === "dark") {
        setDarkMode(true);
        document.documentElement.classList.add("dark");
      }
    } catch {
      // Ignore storage errors
    }
  }, []);

  // Save settings to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
    } catch {
      // Ignore storage errors
    }
  }, [settings]);

  // Cleanup worker pool and object URLs on unmount
  useEffect(() => {
    return () => {
      poolRef.current?.terminate();
      for (const item of itemsRef.current) {
        URL.revokeObjectURL(item.thumbnailUrl);
        if (item.result?.url) URL.revokeObjectURL(item.result.url);
      }
    };
  }, []);

  const showNotice = useCallback((msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice((curr) => (curr === msg ? null : curr)), 4000);
  }, []);

  const toggleTheme = useCallback(() => {
    setDarkMode((prev) => {
      const next = !prev;
      document.documentElement.classList.toggle("dark", next);
      try {
        localStorage.setItem("pixelshrink_theme", next ? "dark" : "light");
      } catch {
        // Ignore
      }
      return next;
    });
  }, []);

  const handleSettingsChange = useCallback((patch: Partial<CompressionSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  }, []);

  const handleResetSettings = useCallback(() => {
    setSettings(DEFAULT_SETTINGS);
    showNotice("Settings reset to defaults.");
  }, [showNotice]);

  const handleFilesAdded = useCallback(
    async (files: File[]) => {
      const validFiles = files.filter(isSupportedImageFile);
      const skipped = files.length - validFiles.length;

      if (validFiles.length === 0) {
        showNotice("No supported image files found (JPG, PNG, WebP, BMP, HEIC).");
        return;
      }

      const newItems: ImageItem[] = [];
      let failedDecode = 0;

      for (const file of validFiles) {
        try {
          const { width, height, thumbnailUrl } = await getImageDimensions(file);
          newItems.push({
            id: `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
            file,
            name: file.name,
            originalSize: file.size,
            originalType: file.type || "image/jpeg",
            originalWidth: width,
            originalHeight: height,
            thumbnailUrl,
            selected: true,
            status: "pending",
            progress: 0,
            crop: null,
          });
        } catch {
          failedDecode++;
        }
      }

      if (newItems.length > 0) {
        setItems((prev) => [...prev, ...newItems]);
      }

      if (skipped > 0 || failedDecode > 0) {
        showNotice(
          `Added ${newItems.length} images. Skipped ${skipped + failedDecode} unsupported or unreadable file(s).`
        );
      }
    },
    [showNotice]
  );

  const handleRemoveItem = useCallback((id: string) => {
    setItems((prev) => {
      const target = prev.find((it) => it.id === id);
      if (target) {
        URL.revokeObjectURL(target.thumbnailUrl);
        if (target.result?.url) URL.revokeObjectURL(target.result.url);
      }
      return prev.filter((it) => it.id !== id);
    });
  }, []);

  const handleClearAll = useCallback(() => {
    if (isProcessing) return;
    setItems((prev) => {
      for (const item of prev) {
        URL.revokeObjectURL(item.thumbnailUrl);
        if (item.result?.url) URL.revokeObjectURL(item.result.url);
      }
      return [];
    });
    setFilterBy("all");
  }, [isProcessing]);

  const handleToggleSelect = useCallback((id: string) => {
    setItems((prev) =>
      prev.map((it) => (it.id === id ? { ...it, selected: !it.selected } : it))
    );
  }, []);

  const handleToggleSelectAll = useCallback(() => {
    setItems((prev) => {
      const allSelected = prev.length > 0 && prev.every((it) => it.selected);
      return prev.map((it) => ({ ...it, selected: !allSelected }));
    });
  }, []);

  const handleApplyCrop = useCallback((id: string, crop: CropSettings | null) => {
    setItems((prev) =>
      prev.map((it) => {
        if (it.id !== id) return it;
        if (it.result?.url) URL.revokeObjectURL(it.result.url);
        return {
          ...it,
          crop,
          status: "pending",
          progress: 0,
          result: undefined,
          error: undefined,
        };
      })
    );
  }, []);

  const handleApplyAspectToAll = useCallback(
    (aspect: number | null, rotation: number) => {
      setItems((prev) =>
        prev.map((it) => {
          if (it.result?.url) URL.revokeObjectURL(it.result.url);
          return {
            ...it,
            crop: {
              croppedAreaPixels: null,
              rotation,
              zoom: 1,
              aspect,
            },
            status: "pending",
            progress: 0,
            result: undefined,
            error: undefined,
          };
        })
      );
      showNotice("Aspect ratio and rotation applied to all images.");
    },
    [showNotice]
  );

  const runCompressionBatch = useCallback(
    (targetIds?: string[]) => {
      const targets = itemsRef.current.filter((it) =>
        targetIds ? targetIds.includes(it.id) : true
      );
      if (targets.length === 0) return;

      // Revoke old result URLs for re-processed items
      const targetIdSet = new Set(targets.map((t) => t.id));
      setItems((prev) =>
        prev.map((it) => {
          if (!targetIdSet.has(it.id)) return it;
          if (it.result?.url) URL.revokeObjectURL(it.result.url);
          return {
            ...it,
            status: "queued",
            progress: 0,
            stageText: "Queued...",
            error: undefined,
            result: undefined,
          };
        })
      );

      setIsProcessing(true);
      const pool = poolRef.current ?? new CompressionWorkerPool();
      poolRef.current = pool;

      let remaining = targets.length;
      const usedNames = new Set<string>();

      const finishOne = () => {
        remaining--;
        if (remaining <= 0) {
          setIsProcessing(false);
        }
      };

      const tasks: PoolTask[] = targets.map((item) => {
        const resolvedFormat = resolveOutputFormat(settings, item.originalType);
        return {
          id: item.id,
          file: item.file,
          settings,
          crop: item.crop,
          resolvedFormat,
          onProgress: (progress, stageText) => {
            setItems((prev) =>
              prev.map((it) =>
                it.id === item.id
                  ? { ...it, status: "processing", progress, stageText }
                  : it
              )
            );
          },
          onComplete: (res) => {
            const rawName = buildOutputFilename(item.name, res.format, settings);
            const outputName = makeUniqueFilename(rawName, usedNames);
            const url = URL.createObjectURL(res.blob);
            setItems((prev) =>
              prev.map((it) =>
                it.id === item.id
                  ? {
                      ...it,
                      status: "done",
                      progress: 100,
                      stageText: "Done",
                      result: {
                        blob: res.blob,
                        url,
                        size: res.size,
                        width: res.width,
                        height: res.height,
                        format: res.format,
                        qualityUsed: res.qualityUsed,
                        iterations: res.iterations,
                        targetBytes: res.targetBytes,
                        targetStatus: res.targetStatus,
                        reductionPercent: res.reductionPercent,
                        outputName,
                        keptOriginal: res.keptOriginal,
                        note: res.note,
                      },
                    }
                  : it
              )
            );
            finishOne();
          },
          onError: (error) => {
            setItems((prev) =>
              prev.map((it) =>
                it.id === item.id
                  ? { ...it, status: "failed", progress: 0, error }
                  : it
              )
            );
            finishOne();
          },
        };
      });

      pool.start(tasks);
    },
    [settings]
  );

  const handleCancel = useCallback(() => {
    poolRef.current?.cancel();
    setIsProcessing(false);
    setItems((prev) =>
      prev.map((it) =>
        it.status === "processing" || it.status === "queued"
          ? { ...it, status: "cancelled", progress: 0, stageText: undefined }
          : it
      )
    );
    showNotice("Compression cancelled.");
  }, [showNotice]);

  const handleRetryFailed = useCallback(() => {
    const failedIds = items
      .filter((it) => it.status === "failed" || it.status === "cancelled")
      .map((it) => it.id);
    if (failedIds.length > 0) runCompressionBatch(failedIds);
  }, [items, runCompressionBatch]);

  const handleDownloadSingle = useCallback((item: ImageItem) => {
    if (!item.result) return;
    downloadBlob(item.result.blob, item.result.outputName);
  }, []);

  const handleDownloadZip = useCallback(
    async (onlySelected: boolean) => {
      const candidates = items.filter(
        (it) =>
          it.status === "done" &&
          it.result &&
          (!onlySelected || it.selected)
      );
      if (candidates.length === 0) {
        showNotice("No compressed images ready to download.");
        return;
      }

      setIsZipping(true);
      try {
        const zip = new JSZip();
        const usedNames = new Set<string>();
        for (const item of candidates) {
          const r = item.result!;
          const uniqueName = makeUniqueFilename(r.outputName, usedNames);
          zip.file(uniqueName, r.blob);
        }
        if (settings.includeCsvInZip) {
          zip.file("pixelshrink-report.csv", generateCsvReport(candidates));
        }
        const blob = await zip.generateAsync({ type: "blob" });
        downloadBlob(blob, `pixelshrink-${candidates.length}-images.zip`);
      } catch {
        showNotice("Failed to create ZIP archive.");
      } finally {
        setIsZipping(false);
      }
    },
    [items, settings.includeCsvInZip, showNotice]
  );

  // Aggregate stats
  const stats: BatchStats = useMemo(() => {
    let processed = 0;
    let failed = 0;
    let pending = 0;
    let processing = 0;
    let totalOriginalSize = 0;
    let totalCompressedSize = 0;
    let achievedCount = 0;
    let notAchievedCount = 0;
    let originalSmallerCount = 0;

    for (const item of items) {
      if (item.status === "done" && item.result) {
        processed++;
        totalOriginalSize += item.originalSize;
        totalCompressedSize += item.result.size;
        if (item.result.targetStatus === "achieved") achievedCount++;
        else if (item.result.targetStatus === "not_achieved") notAchievedCount++;
        else if (item.result.targetStatus === "original_smaller")
          originalSmallerCount++;
      } else if (item.status === "failed") {
        failed++;
      } else if (item.status === "processing" || item.status === "queued") {
        processing++;
      } else {
        pending++;
      }
    }

    const totalSavedBytes = totalOriginalSize - totalCompressedSize;
    const averageReduction =
      totalOriginalSize > 0 ? (totalSavedBytes / totalOriginalSize) * 100 : 0;

    return {
      total: items.length,
      processed,
      failed,
      pending,
      processing,
      totalOriginalSize,
      totalCompressedSize,
      totalSavedBytes,
      averageReduction,
      achievedCount,
      notAchievedCount,
      originalSmallerCount,
    };
  }, [items]);

  const totalQueueOriginalSize = useMemo(
    () => items.reduce((acc, it) => acc + it.originalSize, 0),
    [items]
  );

  const overallProgress = useMemo(() => {
    if (items.length === 0) return 0;
    const sum = items.reduce((acc, it) => acc + it.progress, 0);
    return Math.round(sum / items.length);
  }, [items]);

  const displayedItems = useMemo(() => {
    const filtered = items.filter((it) => {
      if (filterBy === "all") return true;
      if (filterBy === "achieved")
        return it.status === "done" && it.result?.targetStatus === "achieved";
      if (filterBy === "not_achieved")
        return it.status === "done" && it.result?.targetStatus === "not_achieved";
      if (filterBy === "failed") return it.status === "failed";
      if (filterBy === "pending")
        return it.status === "pending" || it.status === "cancelled";
      return true;
    });

    return [...filtered].sort((a, b) => {
      if (sortBy === "name") return a.name.localeCompare(b.name);
      if (sortBy === "originalSize") return b.originalSize - a.originalSize;
      if (sortBy === "compressedSize")
        return (b.result?.size ?? 0) - (a.result?.size ?? 0);
      if (sortBy === "reduction")
        return (b.result?.reductionPercent ?? 0) - (a.result?.reductionPercent ?? 0);
      return 0;
    });
  }, [items, filterBy, sortBy]);

  const allSelected = items.length > 0 && items.every((it) => it.selected);
  const selectedIds = useMemo(
    () => items.filter((it) => it.selected).map((it) => it.id),
    [items]
  );
  const selectedCount = selectedIds.length;
  const selectedDoneCount = items.filter(
    (it) => it.selected && it.status === "done" && it.result
  ).length;
  const failedCount = items.filter(
    (it) => it.status === "failed" || it.status === "cancelled"
  ).length;

  const compressButtonLabel =
    selectedCount === 0
      ? "Select Images to Compress"
      : selectedCount === items.length
        ? `Compress All (${items.length})`
        : `Compress Selected (${selectedCount})`;

  return (
    <div id="top" className="flex min-h-screen flex-col bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <Header darkMode={darkMode} onToggleTheme={toggleTheme} />

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6 lg:px-8">
        {/* Hero */}
        <section className="mb-8 text-center">
          <h1 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl dark:text-slate-100">
            Compress Images to Exact File Sizes
          </h1>
          <p className="mx-auto mt-2.5 max-w-2xl text-sm text-slate-600 sm:text-base dark:text-slate-400">
            Bulk-compress and crop dozens or hundreds of images to 20 KB, 50 KB, 100 KB,
            or any custom target. Powered by local Web Workers — your images never leave
            your device.
          </p>
        </section>

        {/* Notice toast */}
        {notice && (
          <div className="mb-4 rounded-xl border border-blue-200 bg-blue-50 px-4 py-2.5 text-center text-xs font-medium text-blue-800 dark:border-blue-900/60 dark:bg-blue-950/40 dark:text-blue-200">
            {notice}
          </div>
        )}

        {/* Workspace Grid */}
        <div className="grid gap-6 lg:grid-cols-[320px_1fr]">
          {/* Left Settings Panel */}
          <div className="order-2 lg:order-1">
            <div className="lg:sticky lg:top-24">
              <SettingsPanel
                settings={settings}
                disabled={isProcessing}
                onChange={handleSettingsChange}
                onReset={handleResetSettings}
              />
            </div>
          </div>

          {/* Right Workspace */}
          <div className="order-1 space-y-5 lg:order-2">
            <DropZone
              itemCount={items.length}
              selectedCount={selectedCount}
              totalOriginalSize={totalQueueOriginalSize}
              disabled={isProcessing}
              onFilesAdded={handleFilesAdded}
              onClearAll={handleClearAll}
            />

            {/* Primary Action Bar */}
            {items.length > 0 && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3.5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
                <div className="flex flex-wrap items-center gap-2">
                  {!isProcessing ? (
                    <button
                      type="button"
                      disabled={selectedCount === 0}
                      onClick={() => runCompressionBatch(selectedIds)}
                      className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      <Play className="h-4 w-4 fill-current" />
                      {compressButtonLabel}
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={handleCancel}
                      className="inline-flex items-center gap-2 rounded-lg bg-red-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-red-700"
                    >
                      <StopCircle className="h-4 w-4" />
                      Cancel ({overallProgress}%)
                    </button>
                  )}

                  {failedCount > 0 && !isProcessing && (
                    <button
                      type="button"
                      onClick={handleRetryFailed}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-800 hover:bg-amber-100 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-300"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                      Retry ({failedCount})
                    </button>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {selectedDoneCount > 0 && (
                    <button
                      type="button"
                      disabled={isZipping}
                      onClick={() => handleDownloadZip(true)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                    >
                      <Download className="h-3.5 w-3.5" />
                      Selected ({selectedDoneCount})
                    </button>
                  )}

                  {stats.processed > 0 && (
                    <button
                      type="button"
                      disabled={isZipping}
                      onClick={() => handleDownloadZip(false)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-emerald-700 disabled:opacity-50"
                    >
                      {isZipping ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <FileArchive className="h-3.5 w-3.5" />
                      )}
                      Download All ZIP ({stats.processed})
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* Overall Progress Bar */}
            {isProcessing && (
              <div className="rounded-xl border border-blue-200 bg-blue-50/70 p-3 dark:border-blue-900/50 dark:bg-blue-950/30">
                <div className="mb-1.5 flex items-center justify-between text-xs font-medium text-blue-800 dark:text-blue-200">
                  <span>
                    Processing batch ({stats.processed + stats.failed} / {stats.total} done)
                  </span>
                  <span>{overallProgress}%</span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-blue-100 dark:bg-blue-900/50">
                  <div
                    className="h-full rounded-full bg-blue-600 transition-all duration-200"
                    style={{ width: `${overallProgress}%` }}
                  />
                </div>
              </div>
            )}

            {/* Results Summary Dashboard */}
            <ResultsDashboard stats={stats} />

            {/* Queue Controls */}
            {items.length > 0 && (
              <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
                <button
                  type="button"
                  onClick={handleToggleSelectAll}
                  className="inline-flex items-center gap-1.5 font-medium text-slate-700 hover:text-slate-950 dark:text-slate-300 dark:hover:text-slate-100"
                >
                  {allSelected ? (
                    <CheckSquare className="h-4 w-4 text-blue-600" />
                  ) : (
                    <Square className="h-4 w-4" />
                  )}
                  <span>
                    {allSelected ? "Deselect all" : "Select all"}
                    <span className="ml-1.5 text-slate-500 dark:text-slate-400">
                      ({selectedCount}/{items.length} selected)
                    </span>
                  </span>
                </button>

                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={filterBy}
                    onChange={(e) => setFilterBy(e.target.value as FilterOption)}
                    className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                  >
                    <option value="all">All ({items.length})</option>
                    <option value="achieved">Target achieved ({stats.achievedCount})</option>
                    <option value="not_achieved">
                      Not reached ({stats.notAchievedCount})
                    </option>
                    <option value="failed">Failed ({stats.failed})</option>
                    <option value="pending">Pending ({stats.pending})</option>
                  </select>

                  <select
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value as SortOption)}
                    className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                  >
                    <option value="name">Sort: Filename</option>
                    <option value="originalSize">Sort: Original size</option>
                    <option value="compressedSize">Sort: Compressed size</option>
                    <option value="reduction">Sort: Reduction %</option>
                  </select>
                </div>
              </div>
            )}

            {/* Image Grid */}
            {displayedItems.length > 0 && (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {displayedItems.map((item) => (
                  <ImageCard
                    key={item.id}
                    item={item}
                    disabled={isProcessing}
                    onToggleSelect={handleToggleSelect}
                    onRemove={handleRemoveItem}
                    onCrop={setCroppingItem}
                    onCompare={setComparingItem}
                    onDownload={handleDownloadSingle}
                    onRetry={(id) => runCompressionBatch([id])}
                  />
                ))}
              </div>
            )}

            {items.length > 0 && displayedItems.length === 0 && (
              <div className="rounded-xl border border-dashed border-slate-300 py-10 text-center text-sm text-slate-500 dark:border-slate-700 dark:text-slate-400">
                No images match the current filter.
              </div>
            )}
          </div>
        </div>

        {/* Features Section */}
        <section
          id="features"
          className="mt-16 border-t border-slate-200 pt-12 dark:border-slate-800"
        >
          <div className="mb-8 text-center">
            <h2 className="text-xl font-semibold text-slate-900 dark:text-slate-100">
              Built for Fast, Accurate Bulk Compression
            </h2>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              Everything runs locally using HTML5 Canvas, OffscreenCanvas, and Web Workers.
            </p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <FeatureCard
              icon={<Gauge className="h-5 w-5 text-blue-600 dark:text-blue-400" />}
              title="Exact Target Sizes"
              description="Iterative binary search + progressive resizing hits 20 KB, 50 KB, or any custom limit accurately."
            />
            <FeatureCard
              icon={<Layers className="h-5 w-5 text-blue-600 dark:text-blue-400" />}
              title="100+ Image Batches"
              description="Controlled Web Worker pool processes large queues in parallel without freezing your browser."
            />
            <FeatureCard
              icon={<Zap className="h-5 w-5 text-blue-600 dark:text-blue-400" />}
              title="Crop & Rotate Built-In"
              description="Per-image cropping with Free, 1:1, 3:4, 4:3, Passport presets, zoom, and batch aspect ratios."
            />
            <FeatureCard
              icon={<ShieldCheck className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />}
              title="100% Private"
              description="Zero uploads, zero servers, zero tracking. Every byte is processed strictly inside your browser."
            />
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200 bg-white py-6 text-center text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400">
        PixelShrink — Local Bulk Image Compressor &amp; Cropper. Total processed in session:{" "}
        {formatBytes(stats.totalOriginalSize)} → {formatBytes(stats.totalCompressedSize)}.
      </footer>

      {/* Modals */}
      {croppingItem && (
        <CropModal
          item={croppingItem}
          totalCount={items.length}
          onClose={() => setCroppingItem(null)}
          onApply={handleApplyCrop}
          onApplyAspectToAll={handleApplyAspectToAll}
        />
      )}

      {comparingItem && (
        <CompareModal
          item={comparingItem}
          onClose={() => setComparingItem(null)}
          onDownload={handleDownloadSingle}
        />
      )}
    </div>
  );
}

function FeatureCard({
  icon,
  title,
  description,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
}) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
      <div className="mb-3 inline-flex h-10 w-10 items-center justify-center rounded-lg bg-slate-100 dark:bg-slate-800">
        {icon}
      </div>
      <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
        {title}
      </h3>
      <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
        {description}
      </p>
    </div>
  );
}
