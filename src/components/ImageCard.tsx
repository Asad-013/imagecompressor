"use client";

import {
  AlertCircle,
  CheckCircle2,
  Crop,
  Download,
  Eye,
  Loader2,
  RefreshCw,
  X,
} from "lucide-react";
import { cn, formatBytes, formatLabel } from "@/lib/utils";
import { ImageItem } from "@/types/image";

interface ImageCardProps {
  item: ImageItem;
  disabled?: boolean;
  onToggleSelect: (id: string) => void;
  onRemove: (id: string) => void;
  onCrop: (item: ImageItem) => void;
  onCompare: (item: ImageItem) => void;
  onDownload: (item: ImageItem) => void;
  onRetry: (id: string) => void;
}

export function ImageCard({
  item,
  disabled = false,
  onToggleSelect,
  onRemove,
  onCrop,
  onCompare,
  onDownload,
  onRetry,
}: ImageCardProps) {
  const r = item.result;
  const hasCrop = Boolean(
    item.crop?.croppedAreaPixels || (item.crop?.rotation ?? 0) % 360 !== 0
  );

  return (
    <div
      className={cn(
        "group relative flex flex-col overflow-hidden rounded-xl border bg-white transition-all dark:bg-slate-900",
        item.selected
          ? "border-blue-500 ring-1 ring-blue-500/30 dark:border-blue-500"
          : "border-slate-200 dark:border-slate-800"
      )}
    >
      {/* Thumbnail */}
      <div className="relative aspect-[4/3] w-full overflow-hidden bg-slate-100 dark:bg-slate-800">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={r?.url || item.thumbnailUrl}
          alt={item.name}
          className="h-full w-full object-contain"
          loading="lazy"
        />

        {/* Selection checkbox */}
        <label className="absolute left-2.5 top-2.5 flex h-6 w-6 cursor-pointer items-center justify-center rounded-md border border-slate-200 bg-white/95 shadow-sm dark:border-slate-700 dark:bg-slate-900/95">
          <input
            type="checkbox"
            checked={item.selected}
            onChange={() => onToggleSelect(item.id)}
            className="h-3.5 w-3.5 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
            aria-label={`Select ${item.name}`}
          />
        </label>

        {/* Remove button */}
        <button
          type="button"
          disabled={disabled}
          onClick={() => onRemove(item.id)}
          aria-label={`Remove ${item.name}`}
          className="absolute right-2.5 top-2.5 flex h-6 w-6 items-center justify-center rounded-md border border-slate-200 bg-white/95 text-rose-700 shadow-sm transition-colors hover:border-rose-200 hover:bg-rose-50 hover:text-rose-800 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900/95 dark:text-rose-400 dark:hover:border-rose-800 dark:hover:bg-rose-950/60 dark:hover:text-rose-300"
        >
          <X className="h-3.5 w-3.5" />
        </button>

        {/* Crop indicator badge */}
        {hasCrop && (
          <span className="absolute bottom-2 left-2 rounded-md bg-slate-900/75 px-1.5 py-0.5 text-[10px] font-medium text-white backdrop-blur-sm">
            Cropped
          </span>
        )}

        {/* Reduction badge */}
        {item.status === "done" && r && (
          <span
            className={cn(
              "absolute bottom-2 right-2 rounded-md px-1.5 py-0.5 text-[10px] font-semibold text-white shadow-sm",
              r.reductionPercent > 0 ? "bg-emerald-600" : "bg-slate-600"
            )}
          >
            {r.reductionPercent > 0
              ? `-${r.reductionPercent.toFixed(0)}%`
              : "0%"}
          </span>
        )}
      </div>

      {/* Body */}
      <div className="flex flex-1 flex-col gap-2 p-3">
        <div>
          <p
            className="truncate text-xs font-semibold text-slate-900 dark:text-slate-100"
            title={item.name}
          >
            {item.name}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
            Original: {formatBytes(item.originalSize)} • {item.originalWidth}×
            {item.originalHeight}
          </p>
        </div>

        {/* Status Area */}
        {item.status === "processing" || item.status === "queued" ? (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[11px] text-blue-600 dark:text-blue-400">
              <span className="inline-flex items-center gap-1">
                <Loader2 className="h-3 w-3 animate-spin" />
                {item.stageText || "Queued..."}
              </span>
              <span>{item.progress}%</span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
              <div
                className="h-full rounded-full bg-blue-600 transition-all duration-150"
                style={{ width: `${item.progress}%` }}
              />
            </div>
          </div>
        ) : item.status === "done" && r ? (
          <div className="space-y-1 rounded-lg bg-slate-50 p-2 text-[11px] dark:bg-slate-800/50">
            <div className="flex items-center justify-between">
              <span className="text-slate-500 dark:text-slate-400">Compressed:</span>
              <span className="font-semibold text-slate-900 dark:text-slate-100">
                {formatBytes(r.size)} ({formatLabel(r.format)})
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-500 dark:text-slate-400">Dimensions:</span>
              <span className="text-slate-700 dark:text-slate-300">
                {r.width}×{r.height}
              </span>
            </div>
            <div className="flex items-center gap-1 pt-0.5">
              {r.targetStatus === "achieved" ? (
                <span className="inline-flex items-center gap-1 font-medium text-emerald-600 dark:text-emerald-400">
                  <CheckCircle2 className="h-3 w-3" />
                  Target achieved
                </span>
              ) : r.targetStatus === "not_achieved" ? (
                <span className="inline-flex items-center gap-1 font-medium text-amber-600 dark:text-amber-400">
                  <AlertCircle className="h-3 w-3" />
                  Target not reached
                </span>
              ) : r.targetStatus === "original_smaller" ? (
                <span className="inline-flex items-center gap-1 font-medium text-slate-600 dark:text-slate-300">
                  <CheckCircle2 className="h-3 w-3" />
                  Original already smaller
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 font-medium text-blue-600 dark:text-blue-400">
                  <CheckCircle2 className="h-3 w-3" />
                  Quality {r.qualityUsed}%
                </span>
              )}
            </div>
          </div>
        ) : item.status === "failed" ? (
          <div className="rounded-lg border border-red-200 bg-red-50 p-2 text-[11px] text-red-700 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300">
            <p className="line-clamp-2">{item.error || "Compression failed"}</p>
          </div>
        ) : item.status === "cancelled" ? (
          <div className="text-[11px] text-slate-500 dark:text-slate-400">
            Cancelled — ready to retry
          </div>
        ) : (
          <div className="text-[11px] text-slate-400 dark:text-slate-500">
            Ready to compress
          </div>
        )}

        {/* Actions */}
        <div className="mt-auto flex items-center gap-1.5 pt-1">
          <button
            type="button"
            disabled={disabled}
            onClick={() => onCrop(item)}
            className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg border border-slate-200 px-2 py-1.5 text-[11px] font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <Crop className="h-3 w-3" />
            Crop
          </button>

          {item.status === "done" && r ? (
            <>
              <button
                type="button"
                onClick={() => onCompare(item)}
                className="inline-flex items-center justify-center rounded-lg border border-slate-200 p-1.5 text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                title="Compare before / after"
              >
                <Eye className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onDownload(item)}
                className="inline-flex items-center justify-center rounded-lg bg-blue-600 p-1.5 text-white transition-colors hover:bg-blue-700"
                title="Download compressed image"
              >
                <Download className="h-3.5 w-3.5" />
              </button>
            </>
          ) : item.status === "failed" || item.status === "cancelled" ? (
            <button
              type="button"
              disabled={disabled}
              onClick={() => onRetry(item.id)}
              className="inline-flex items-center justify-center gap-1 rounded-lg bg-amber-600 px-2.5 py-1.5 text-[11px] font-medium text-white transition-colors hover:bg-amber-700 disabled:opacity-50"
            >
              <RefreshCw className="h-3 w-3" />
              Retry
            </button>
          ) : null}
        </div>
      </div>
    </div>
  );
}
