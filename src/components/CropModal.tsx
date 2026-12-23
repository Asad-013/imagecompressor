"use client";

import { useCallback, useState } from "react";
import Cropper, { Area } from "react-easy-crop";
import { RotateCcw, RotateCw, X, ZoomIn } from "lucide-react";
import { CROP_ASPECT_PRESETS } from "@/lib/constants";
import { cn } from "@/lib/utils";
import { CropSettings, ImageItem } from "@/types/image";

interface CropModalProps {
  item: ImageItem;
  totalCount: number;
  onClose: () => void;
  onApply: (id: string, crop: CropSettings | null) => void;
  onApplyAspectToAll: (aspect: number | null, rotation: number) => void;
}

export function CropModal({
  item,
  totalCount,
  onClose,
  onApply,
  onApplyAspectToAll,
}: CropModalProps) {
  const [crop, setCrop] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(item.crop?.zoom ?? 1);
  const [rotation, setRotation] = useState(item.crop?.rotation ?? 0);
  const [aspect, setAspect] = useState<number | null>(item.crop?.aspect ?? null);
  const [customW, setCustomW] = useState("4");
  const [customH, setCustomH] = useState("5");
  const [croppedAreaPixels, setCroppedAreaPixels] = useState<Area | null>(
    item.crop?.croppedAreaPixels ?? null
  );

  const onCropComplete = useCallback((_: Area, pixels: Area) => {
    setCroppedAreaPixels(pixels);
  }, []);

  const handleReset = () => {
    setCrop({ x: 0, y: 0 });
    setZoom(1);
    setRotation(0);
    setAspect(null);
    setCroppedAreaPixels(null);
  };

  const handleApplyCustomAspect = () => {
    const w = Number(customW);
    const h = Number(customH);
    if (Number.isFinite(w) && Number.isFinite(h) && w > 0 && h > 0) {
      setAspect(w / h);
    }
  };

  const handleSave = () => {
    onApply(item.id, {
      croppedAreaPixels,
      rotation,
      zoom,
      aspect,
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-sm">
      <div className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5 dark:border-slate-800">
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Crop &amp; Rotate
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {item.name} • {item.originalWidth}×{item.originalHeight}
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

        {/* Crop Canvas */}
        <div className="relative h-[50vh] min-h-[300px] w-full bg-slate-900">
          <Cropper
            image={item.thumbnailUrl}
            crop={crop}
            zoom={zoom}
            rotation={rotation}
            aspect={aspect ?? undefined}
            onCropChange={setCrop}
            onZoomChange={setZoom}
            onCropComplete={onCropComplete}
          />
        </div>

        {/* Controls */}
        <div className="space-y-4 border-t border-slate-200 p-5 dark:border-slate-800">
          {/* Aspect Ratio Presets */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              Aspect:
            </span>
            {CROP_ASPECT_PRESETS.map((preset) => (
              <button
                key={preset.label}
                type="button"
                onClick={() => setAspect(preset.value)}
                className={cn(
                  "rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors",
                  aspect === preset.value
                    ? "border-blue-600 bg-blue-600 text-white"
                    : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                )}
              >
                {preset.label}
              </button>
            ))}

            <div className="ml-auto flex items-center gap-1.5">
              <input
                type="number"
                min={1}
                value={customW}
                onChange={(e) => setCustomW(e.target.value)}
                className="w-12 rounded-md border border-slate-200 px-1.5 py-1 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                aria-label="Custom aspect width"
              />
              <span className="text-xs text-slate-400">:</span>
              <input
                type="number"
                min={1}
                value={customH}
                onChange={(e) => setCustomH(e.target.value)}
                className="w-12 rounded-md border border-slate-200 px-1.5 py-1 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                aria-label="Custom aspect height"
              />
              <button
                type="button"
                onClick={handleApplyCustomAspect}
                className="rounded-md border border-slate-200 px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                Set
              </button>
            </div>
          </div>

          {/* Zoom & Rotate */}
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex min-w-[200px] flex-1 items-center gap-3">
              <ZoomIn className="h-4 w-4 text-slate-500" />
              <input
                type="range"
                min={1}
                max={3}
                step={0.05}
                value={zoom}
                onChange={(e) => setZoom(Number(e.target.value))}
                className="w-full accent-blue-600"
              />
              <span className="w-10 text-right text-xs text-slate-600 dark:text-slate-300">
                {zoom.toFixed(1)}×
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setRotation((r) => (r - 90 + 360) % 360)}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Rotate Left
              </button>
              <button
                type="button"
                onClick={() => setRotation((r) => (r + 90) % 360)}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <RotateCw className="h-3.5 w-3.5" />
                Rotate Right
              </button>
              <button
                type="button"
                onClick={handleReset}
                className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                Reset
              </button>
            </div>
          </div>

          {/* Footer actions */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            {totalCount > 1 ? (
              <button
                type="button"
                onClick={() => {
                  onApplyAspectToAll(aspect, rotation);
                  onClose();
                }}
                className="rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-xs font-medium text-blue-700 hover:bg-blue-100 dark:border-blue-900/60 dark:bg-blue-950/40 dark:text-blue-300"
              >
                Apply aspect &amp; rotation to all ({totalCount})
              </button>
            ) : (
              <div />
            )}

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSave}
                className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
              >
                Apply Crop
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
