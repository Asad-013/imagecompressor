"use client";

import { useState } from "react";
import { Download, X } from "lucide-react";
import { formatBytes, formatLabel } from "@/lib/utils";
import { ImageItem } from "@/types/image";

interface CompareModalProps {
  item: ImageItem;
  onClose: () => void;
  onDownload: (item: ImageItem) => void;
}

export function CompareModal({ item, onClose, onDownload }: CompareModalProps) {
  const [slider, setSlider] = useState(50);
  const r = item.result;

  if (!r) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm">
      <div className="flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5 dark:border-slate-800">
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Before / After Comparison
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {item.name} • Drag slider to compare original vs compressed
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Comparison Viewport */}
        <div className="relative flex flex-1 items-center justify-center overflow-hidden bg-slate-950 p-4">
          <div className="relative max-h-[60vh] w-full max-w-3xl select-none overflow-hidden rounded-lg">
            {/* Original (bottom layer) */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={item.thumbnailUrl}
              alt="Original"
              className="mx-auto block max-h-[60vh] w-full object-contain"
            />
            {/* Compressed (clipped top layer) */}
            <div
              className="absolute inset-0 overflow-hidden"
              style={{ clipPath: `inset(0 0 0 ${slider}%)` }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={r.url}
                alt="Compressed"
                className="mx-auto block max-h-[60vh] w-full object-contain"
              />
            </div>

            {/* Divider line */}
            <div
              className="pointer-events-none absolute inset-y-0 w-0.5 bg-white shadow"
              style={{ left: `${slider}%` }}
            />

            {/* Labels */}
            <span className="absolute left-3 top-3 rounded-md bg-slate-900/75 px-2 py-1 text-[11px] font-medium text-white">
              Original • {formatBytes(item.originalSize)}
            </span>
            <span className="absolute right-3 top-3 rounded-md bg-blue-600/90 px-2 py-1 text-[11px] font-medium text-white">
              Compressed • {formatBytes(r.size)}
            </span>
          </div>
        </div>

        {/* Footer Controls */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-slate-200 px-5 py-3.5 dark:border-slate-800">
          <div className="flex min-w-[200px] flex-1 items-center gap-3">
            <span className="text-xs text-slate-500">Original</span>
            <input
              type="range"
              min={0}
              max={100}
              value={slider}
              onChange={(e) => setSlider(Number(e.target.value))}
              className="w-full accent-blue-600"
            />
            <span className="text-xs text-slate-500">Compressed</span>
          </div>

          <div className="flex items-center gap-3 text-xs text-slate-600 dark:text-slate-300">
            <span>
              {r.width}×{r.height} • {formatLabel(r.format)} • Q{r.qualityUsed}% •{" "}
              <strong className="text-emerald-600 dark:text-emerald-400">
                -{r.reductionPercent.toFixed(1)}%
              </strong>
            </span>
            <button
              type="button"
              onClick={() => onDownload(item)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-700"
            >
              <Download className="h-3.5 w-3.5" />
              Download
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
