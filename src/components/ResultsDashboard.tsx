"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { formatBytes } from "@/lib/utils";
import { BatchStats } from "@/types/image";

interface ResultsDashboardProps {
  stats: BatchStats;
}

export function ResultsDashboard({ stats }: ResultsDashboardProps) {
  const [copied, setCopied] = useState(false);

  if (stats.processed === 0 && stats.failed === 0) return null;

  const handleCopyStats = async () => {
    const text = [
      `PixelShrink Compression Summary`,
      `Processed: ${stats.processed}/${stats.total}`,
      `Original Size: ${formatBytes(stats.totalOriginalSize)}`,
      `Compressed Size: ${formatBytes(stats.totalCompressedSize)}`,
      `Space Saved: ${formatBytes(Math.max(0, stats.totalSavedBytes))} (${stats.averageReduction.toFixed(1)}%)`,
      `Targets Achieved: ${stats.achievedCount}`,
      `Targets Not Reached: ${stats.notAchievedCount}`,
      `Failed: ${stats.failed}`,
    ].join("\n");

    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard API unavailable
    }
  };

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <div className="mb-4 flex items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
          Results Summary
        </h3>
        <button
          type="button"
          onClick={handleCopyStats}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
        >
          {copied ? (
            <>
              <Check className="h-3.5 w-3.5 text-emerald-600" />
              Copied
            </>
          ) : (
            <>
              <Copy className="h-3.5 w-3.5" />
              Copy stats
            </>
          )}
        </button>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <StatCard label="Processed" value={`${stats.processed}/${stats.total}`} />
        <StatCard label="Original" value={formatBytes(stats.totalOriginalSize)} />
        <StatCard
          label="Compressed"
          value={formatBytes(stats.totalCompressedSize)}
          highlight="blue"
        />
        <StatCard
          label="Saved"
          value={`${stats.averageReduction.toFixed(1)}%`}
          subValue={formatBytes(Math.max(0, stats.totalSavedBytes))}
          highlight="emerald"
        />
        <StatCard
          label="Target Achieved"
          value={String(stats.achievedCount)}
          highlight="emerald"
        />
        <StatCard
          label="Missed / Failed"
          value={String(stats.notAchievedCount + stats.failed)}
          highlight={stats.notAchievedCount + stats.failed > 0 ? "amber" : undefined}
        />
      </div>
    </section>
  );
}

function StatCard({
  label,
  value,
  subValue,
  highlight,
}: {
  label: string;
  value: string;
  subValue?: string;
  highlight?: "blue" | "emerald" | "amber";
}) {
  const colorClass =
    highlight === "blue"
      ? "text-blue-600 dark:text-blue-400"
      : highlight === "emerald"
        ? "text-emerald-600 dark:text-emerald-400"
        : highlight === "amber"
          ? "text-amber-600 dark:text-amber-400"
          : "text-slate-900 dark:text-slate-100";

  return (
    <div className="rounded-xl border border-slate-100 bg-slate-50/70 px-3 py-2.5 dark:border-slate-800 dark:bg-slate-800/40">
      <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
        {label}
      </div>
      <div className={`mt-0.5 text-base font-semibold ${colorClass}`}>{value}</div>
      {subValue && (
        <div className="text-[11px] text-slate-500 dark:text-slate-400">
          {subValue}
        </div>
      )}
    </div>
  );
}
