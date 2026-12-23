"use client";

import { AlertTriangle, Lock, RotateCcw, SlidersHorizontal, Unlock } from "lucide-react";
import {
  BD_GOVT_RESIZE_PRESETS,
  QUALITY_PRESET_VALUES,
  RESOLUTION_PRESETS,
  TARGET_SIZE_PRESETS_KB,
} from "@/lib/constants";
import { cn, getTargetBytes } from "@/lib/utils";
import { CompressionSettings, OutputFormat, TargetMode } from "@/types/image";

interface SettingsPanelProps {
  settings: CompressionSettings;
  disabled?: boolean;
  onChange: (patch: Partial<CompressionSettings>) => void;
  onReset: () => void;
}

export function SettingsPanel({
  settings,
  disabled = false,
  onChange,
  onReset,
}: SettingsPanelProps) {
  const targetBytes = getTargetBytes(settings);
  const isVerySmallTarget =
    targetBytes !== null && targetBytes <= 50 * 1024;
  const showPngWarning =
    settings.outputFormat === "image/png" &&
    targetBytes !== null &&
    targetBytes <= 200 * 1024;

  const activePresetKb =
    settings.targetMode !== "best_quality" && settings.targetSizeUnit === "KB"
      ? settings.targetSizeValue
      : null;

  return (
    <aside className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <div className="mb-5 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <SlidersHorizontal className="h-4 w-4 text-blue-600 dark:text-blue-400" />
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Compression Settings
          </h2>
        </div>
        <button
          type="button"
          onClick={onReset}
          disabled={disabled}
          className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-800 disabled:opacity-50 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-200"
        >
          <RotateCcw className="h-3 w-3" />
          Reset
        </button>
      </div>

      <div className="space-y-6">
        {/* Target Mode */}
        <section className="space-y-2.5">
          <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
            Compression Mode
          </label>
          <div className="grid grid-cols-3 gap-1.5 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
            {(
              [
                { value: "max", label: "Max Size" },
                { value: "approx", label: "Approx" },
                { value: "best_quality", label: "Best Quality" },
              ] as Array<{ value: TargetMode; label: string }>
            ).map((mode) => (
              <button
                key={mode.value}
                type="button"
                disabled={disabled}
                onClick={() => onChange({ targetMode: mode.value })}
                className={cn(
                  "rounded-lg px-2 py-1.5 text-xs font-medium transition-all",
                  settings.targetMode === mode.value
                    ? "bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-slate-100"
                    : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
                )}
              >
                {mode.label}
              </button>
            ))}
          </div>
        </section>

        {/* Target File Size */}
        {settings.targetMode !== "best_quality" && (
          <section className="space-y-3">
            <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              Target File Size
            </label>

            <div className="grid grid-cols-4 gap-1.5">
              {TARGET_SIZE_PRESETS_KB.map((kb) => (
                <button
                  key={kb}
                  type="button"
                  disabled={disabled}
                  onClick={() =>
                    onChange({
                      targetSizeValue: kb,
                      targetSizeUnit: "KB",
                    })
                  }
                  className={cn(
                    "rounded-lg border px-2 py-1.5 text-xs font-medium transition-colors",
                    activePresetKb === kb
                      ? "border-blue-600 bg-blue-600 text-white"
                      : "border-slate-200 bg-white text-slate-700 hover:border-blue-300 hover:bg-blue-50/50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-blue-500"
                  )}
                >
                  {kb} KB
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              <input
                type="number"
                min={1}
                step={settings.targetSizeUnit === "MB" ? 0.1 : 1}
                disabled={disabled}
                value={settings.targetSizeValue || ""}
                onChange={(e) =>
                  onChange({
                    targetSizeValue: Math.max(1, Number(e.target.value) || 0),
                  })
                }
                placeholder="Custom size"
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
              <select
                disabled={disabled}
                value={settings.targetSizeUnit}
                onChange={(e) =>
                  onChange({
                    targetSizeUnit: e.target.value as "KB" | "MB",
                  })
                }
                className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                <option value="KB">KB</option>
                <option value="MB">MB</option>
              </select>
            </div>

            {isVerySmallTarget && (
              <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-2.5 text-xs text-amber-800 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-300">
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span>
                  Very small target sizes (≤ 50 KB) may aggressively reduce visual
                  quality and image dimensions.
                </span>
              </div>
            )}
          </section>
        )}

        {/* Output Format */}
        <section className="space-y-2.5">
          <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
            Output Format
          </label>
          <div className="grid grid-cols-4 gap-1.5">
            {(
              [
                { value: "auto", label: "Auto" },
                { value: "image/webp", label: "WebP" },
                { value: "image/jpeg", label: "JPEG" },
                { value: "image/png", label: "PNG" },
              ] as Array<{ value: OutputFormat; label: string }>
            ).map((fmt) => (
              <button
                key={fmt.value}
                type="button"
                disabled={disabled}
                onClick={() => onChange({ outputFormat: fmt.value })}
                className={cn(
                  "rounded-lg border px-2 py-1.5 text-xs font-medium transition-colors",
                  settings.outputFormat === fmt.value
                    ? "border-blue-600 bg-blue-50 text-blue-700 dark:bg-blue-950/50 dark:text-blue-300"
                    : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                )}
              >
                {fmt.label}
              </button>
            ))}
          </div>
          {showPngWarning && (
            <p className="text-xs text-amber-700 dark:text-amber-300">
              PNG is lossless and rarely reaches small target sizes. Consider WebP or
              JPEG for aggressive compression.
            </p>
          )}
        </section>

        {/* Quality Preset */}
        <section className="space-y-2.5">
          <div className="flex items-center justify-between">
            <label className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              Quality Preference
            </label>
            <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
              {settings.qualityPreset === "custom"
                ? `${settings.customQuality}%`
                : `${QUALITY_PRESET_VALUES[settings.qualityPreset].value}%`}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-1.5">
            {(
              Object.keys(QUALITY_PRESET_VALUES) as Array<
                keyof typeof QUALITY_PRESET_VALUES
              >
            ).map((key) => (
              <button
                key={key}
                type="button"
                disabled={disabled}
                onClick={() =>
                  onChange({
                    qualityPreset: key,
                    customQuality: QUALITY_PRESET_VALUES[key].value,
                  })
                }
                className={cn(
                  "rounded-lg border px-2.5 py-1.5 text-left text-xs font-medium transition-colors",
                  settings.qualityPreset === key
                    ? "border-blue-600 bg-blue-50 text-blue-700 dark:bg-blue-950/50 dark:text-blue-300"
                    : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                )}
              >
                {QUALITY_PRESET_VALUES[key].label}
              </button>
            ))}
          </div>

          <input
            type="range"
            min={1}
            max={100}
            disabled={disabled}
            value={settings.customQuality}
            onChange={(e) =>
              onChange({
                qualityPreset: "custom",
                customQuality: Number(e.target.value),
              })
            }
            className="w-full accent-blue-600"
          />
        </section>

        {/* Resolution */}
        <section className="space-y-2.5">
          <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
            Resize / Max Resolution
          </label>

          {/* Bangladesh Govt Quick Presets */}
          <div className="grid grid-cols-2 gap-1.5">
            {BD_GOVT_RESIZE_PRESETS.map((preset) => {
              const isActive =
                settings.resolutionPreset === "custom" &&
                settings.customWidth === preset.width &&
                settings.customHeight === preset.height;
              return (
                <button
                  key={preset.id}
                  type="button"
                  disabled={disabled}
                  title={preset.hint}
                  onClick={() =>
                    onChange({
                      resolutionPreset: "custom",
                      customWidth: preset.width,
                      customHeight: preset.height,
                      maintainAspectRatio: false,
                      targetSizeValue: preset.suggestedTargetKb,
                      targetSizeUnit: "KB",
                      targetMode: "max",
                    })
                  }
                  className={cn(
                    "flex flex-col items-start rounded-lg border px-2.5 py-2 text-left transition-colors",
                    isActive
                      ? "border-blue-600 bg-blue-50 text-blue-700 dark:bg-blue-950/50 dark:text-blue-300"
                      : "border-slate-200 bg-white text-slate-700 hover:border-blue-300 hover:bg-blue-50/40 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                  )}
                >
                  <span className="text-xs font-semibold">{preset.label}</span>
                  <span className="text-[10px] opacity-80">
                    {preset.dimensions} • ≤{preset.suggestedTargetKb} KB
                  </span>
                </button>
              );
            })}
          </div>

          <select
            disabled={disabled}
            value={settings.resolutionPreset}
            onChange={(e) =>
              onChange({
                resolutionPreset: e.target.value as CompressionSettings["resolutionPreset"],
              })
            }
            className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          >
            {RESOLUTION_PRESETS.map((preset) => (
              <option key={preset.value} value={preset.value}>
                {preset.label}
              </option>
            ))}
          </select>

          {settings.resolutionPreset === "custom" && (
            <div className="space-y-2 pt-1">
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  min={16}
                  placeholder="Width"
                  disabled={disabled}
                  value={settings.customWidth ?? ""}
                  onChange={(e) =>
                    onChange({
                      customWidth: e.target.value ? Number(e.target.value) : null,
                    })
                  }
                  className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                />
                <span className="text-xs text-slate-400">×</span>
                <input
                  type="number"
                  min={16}
                  placeholder="Height"
                  disabled={disabled}
                  value={settings.customHeight ?? ""}
                  onChange={(e) =>
                    onChange({
                      customHeight: e.target.value ? Number(e.target.value) : null,
                    })
                  }
                  className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                />
              </div>
              <button
                type="button"
                disabled={disabled}
                onClick={() =>
                  onChange({ maintainAspectRatio: !settings.maintainAspectRatio })
                }
                className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200"
              >
                {settings.maintainAspectRatio ? (
                  <Lock className="h-3.5 w-3.5 text-blue-600" />
                ) : (
                  <Unlock className="h-3.5 w-3.5" />
                )}
                {settings.maintainAspectRatio
                  ? "Aspect ratio locked"
                  : "Aspect ratio unlocked"}
              </button>
            </div>
          )}
        </section>

        {/* Output options */}
        <section className="space-y-2.5 border-t border-slate-100 pt-4 dark:border-slate-800">
          <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
            Output Options
          </label>
          <div className="grid grid-cols-2 gap-2">
            <input
              type="text"
              placeholder="Prefix"
              disabled={disabled}
              value={settings.filenamePrefix}
              onChange={(e) => onChange({ filenamePrefix: e.target.value })}
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            />
            <input
              type="text"
              placeholder="Suffix (e.g. -min)"
              disabled={disabled}
              value={settings.filenameSuffix}
              onChange={(e) => onChange({ filenameSuffix: e.target.value })}
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            />
          </div>
          <label className="flex cursor-pointer items-center gap-2 text-xs text-slate-600 dark:text-slate-400">
            <input
              type="checkbox"
              disabled={disabled}
              checked={settings.includeCsvInZip}
              onChange={(e) => onChange({ includeCsvInZip: e.target.checked })}
              className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
            />
            Include CSV report in ZIP
          </label>
        </section>
      </div>
    </aside>
  );
}
