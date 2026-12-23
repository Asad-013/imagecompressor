import {
  MAX_BINARY_SEARCH_STEPS,
  MAX_QUALITY,
  MAX_RESIZE_PASSES,
  MIN_DIMENSION_PX,
  MIN_QUALITY,
  QUALITY_PRESET_VALUES,
} from "@/lib/constants";
import { getTargetBytes } from "@/lib/utils";
import {
  CompressionSettings,
  CropSettings,
  TargetStatus,
} from "@/types/image";

export interface EngineProgressCallback {
  (progress: number, stageText: string): void;
}

export interface EngineResult {
  blob: Blob;
  size: number;
  width: number;
  height: number;
  format: string;
  qualityUsed: number;
  iterations: number;
  targetBytes: number | null;
  targetStatus: TargetStatus;
  reductionPercent: number;
  keptOriginal: boolean;
  note?: string;
}

type AnyCanvas = OffscreenCanvas | HTMLCanvasElement;
type AnyContext2D = OffscreenCanvasRenderingContext2D | CanvasRenderingContext2D;

function createCanvas(width: number, height: number): AnyCanvas {
  const w = Math.max(1, Math.round(width));
  const h = Math.max(1, Math.round(height));
  if (typeof OffscreenCanvas !== "undefined") {
    return new OffscreenCanvas(w, h);
  }
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  return canvas;
}

function get2DContext(canvas: AnyCanvas): AnyContext2D {
  const ctx = canvas.getContext("2d") as AnyContext2D | null;
  if (!ctx) {
    throw new Error("Unable to acquire 2D canvas context");
  }
  return ctx;
}

async function canvasToBlob(
  canvas: AnyCanvas,
  mimeType: "image/webp" | "image/jpeg" | "image/png",
  quality: number
): Promise<Blob> {
  if (typeof OffscreenCanvas !== "undefined" && canvas instanceof OffscreenCanvas) {
    return await canvas.convertToBlob({
      type: mimeType,
      quality: mimeType === "image/png" ? undefined : quality,
    });
  }
  return await new Promise<Blob>((resolve, reject) => {
    (canvas as HTMLCanvasElement).toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error("Canvas encoding returned an empty blob"));
      },
      mimeType,
      mimeType === "image/png" ? undefined : quality
    );
  });
}

function getBaseQuality(settings: CompressionSettings): number {
  if (settings.qualityPreset === "custom") {
    return Math.min(MAX_QUALITY, Math.max(MIN_QUALITY, settings.customQuality / 100));
  }
  return QUALITY_PRESET_VALUES[settings.qualityPreset].value / 100;
}

function computeInitialDimensions(
  srcW: number,
  srcH: number,
  settings: CompressionSettings
): { width: number; height: number } {
  const preset = settings.resolutionPreset;
  if (preset === "original") {
    return { width: srcW, height: srcH };
  }
  if (preset === "custom") {
    const cw = settings.customWidth && settings.customWidth > 0 ? settings.customWidth : null;
    const ch = settings.customHeight && settings.customHeight > 0 ? settings.customHeight : null;
    if (!cw && !ch) return { width: srcW, height: srcH };
    if (!settings.maintainAspectRatio) {
      return {
        width: Math.max(1, Math.round(cw ?? srcW)),
        height: Math.max(1, Math.round(ch ?? srcH)),
      };
    }
    const aspect = srcW / srcH;
    if (cw && ch) {
      const scale = Math.min(cw / srcW, ch / srcH);
      return {
        width: Math.max(1, Math.round(srcW * scale)),
        height: Math.max(1, Math.round(srcH * scale)),
      };
    }
    if (cw) {
      return {
        width: Math.max(1, Math.round(cw)),
        height: Math.max(1, Math.round(cw / aspect)),
      };
    }
    return {
      width: Math.max(1, Math.round(ch! * aspect)),
      height: Math.max(1, Math.round(ch!)),
    };
  }
  const maxDim = Number(preset);
  if (!Number.isFinite(maxDim) || maxDim <= 0) {
    return { width: srcW, height: srcH };
  }
  const largest = Math.max(srcW, srcH);
  if (largest <= maxDim) {
    return { width: srcW, height: srcH };
  }
  const scale = maxDim / largest;
  return {
    width: Math.max(1, Math.round(srcW * scale)),
    height: Math.max(1, Math.round(srcH * scale)),
  };
}

function getRotatedSize(width: number, height: number, rotationDeg: number) {
  const rad = (rotationDeg * Math.PI) / 180;
  return {
    width: Math.round(Math.abs(Math.cos(rad) * width) + Math.abs(Math.sin(rad) * height)),
    height: Math.round(Math.abs(Math.sin(rad) * width) + Math.abs(Math.cos(rad) * height)),
  };
}

async function decodeImageBitmap(file: File): Promise<ImageBitmap> {
  try {
    return await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    return await createImageBitmap(file);
  }
}

function renderSourceCanvas(
  bitmap: ImageBitmap,
  crop: CropSettings | null,
  mimeType: "image/webp" | "image/jpeg" | "image/png"
): AnyCanvas {
  const rotation = crop?.rotation ?? 0;
  const hasRotation = rotation % 360 !== 0;
  const hasCrop = crop?.croppedAreaPixels !== null && crop?.croppedAreaPixels !== undefined;

  if (!hasRotation && !hasCrop) {
    const canvas = createCanvas(bitmap.width, bitmap.height);
    const ctx = get2DContext(canvas);
    if (mimeType === "image/jpeg") {
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
    ctx.drawImage(bitmap, 0, 0);
    return canvas;
  }

  // First draw rotated bitmap onto a bounding canvas
  const rotBox = getRotatedSize(bitmap.width, bitmap.height, rotation);
  const rotCanvas = createCanvas(rotBox.width, rotBox.height);
  const rotCtx = get2DContext(rotCanvas);
  if (mimeType === "image/jpeg") {
    rotCtx.fillStyle = "#ffffff";
    rotCtx.fillRect(0, 0, rotBox.width, rotBox.height);
  }
  rotCtx.translate(rotBox.width / 2, rotBox.height / 2);
  rotCtx.rotate((rotation * Math.PI) / 180);
  rotCtx.drawImage(bitmap, -bitmap.width / 2, -bitmap.height / 2);

  if (!hasCrop || !crop?.croppedAreaPixels) {
    return rotCanvas;
  }

  const area = crop.croppedAreaPixels;
  const sx = Math.max(0, Math.round(area.x));
  const sy = Math.max(0, Math.round(area.y));
  const sw = Math.max(1, Math.min(rotBox.width - sx, Math.round(area.width)));
  const sh = Math.max(1, Math.min(rotBox.height - sy, Math.round(area.height)));

  const cropCanvas = createCanvas(sw, sh);
  const cropCtx = get2DContext(cropCanvas);
  if (mimeType === "image/jpeg") {
    cropCtx.fillStyle = "#ffffff";
    cropCtx.fillRect(0, 0, sw, sh);
  }
  cropCtx.drawImage(rotCanvas as CanvasImageSource, sx, sy, sw, sh, 0, 0, sw, sh);
  // Release rotated canvas memory
  rotCanvas.width = 0;
  rotCanvas.height = 0;
  return cropCanvas;
}

function drawResized(
  source: AnyCanvas,
  targetW: number,
  targetH: number,
  mimeType: "image/webp" | "image/jpeg" | "image/png"
): AnyCanvas {
  const w = Math.max(1, Math.round(targetW));
  const h = Math.max(1, Math.round(targetH));
  if (source.width === w && source.height === h) {
    return source;
  }
  const canvas = createCanvas(w, h);
  const ctx = get2DContext(canvas);
  if (mimeType === "image/jpeg") {
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, w, h);
  }
  if ("imageSmoothingEnabled" in ctx) {
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
  }
  ctx.drawImage(source as CanvasImageSource, 0, 0, w, h);
  return canvas;
}

export async function compressImage(
  file: File,
  settings: CompressionSettings,
  crop: CropSettings | null,
  resolvedFormat: "image/webp" | "image/jpeg" | "image/png",
  onProgress?: EngineProgressCallback
): Promise<EngineResult> {
  onProgress?.(5, "Decoding image...");

  let bitmap: ImageBitmap;
  try {
    bitmap = await decodeImageBitmap(file);
  } catch {
    throw new Error(
      `Could not decode "${file.name}". The file may be corrupted or in an unsupported format.`
    );
  }

  let sourceCanvas: AnyCanvas | null = null;
  let workingCanvas: AnyCanvas | null = null;

  try {
    onProgress?.(15, "Preparing crop & dimensions...");
    sourceCanvas = renderSourceCanvas(bitmap, crop, resolvedFormat);
    bitmap.close();

    const { width: initW, height: initH } = computeInitialDimensions(
      sourceCanvas.width,
      sourceCanvas.height,
      settings
    );

    const targetBytes = getTargetBytes(settings);
    const baseQuality = getBaseQuality(settings);
    const hasEdits =
      (crop?.croppedAreaPixels !== null && crop?.croppedAreaPixels !== undefined) ||
      ((crop?.rotation ?? 0) % 360 !== 0);

    let iterations = 0;

    // Mode 1: Best quality (no target file size)
    if (settings.targetMode === "best_quality" || targetBytes === null) {
      onProgress?.(55, "Encoding image...");
      workingCanvas = drawResized(sourceCanvas, initW, initH, resolvedFormat);
      const blob = await canvasToBlob(workingCanvas, resolvedFormat, baseQuality);
      iterations = 1;

      const keepOriginal =
        !settings.allowLargerThanOriginal &&
        !hasEdits &&
        file.size <= blob.size;

      const finalBlob = keepOriginal ? file : blob;
      const finalSize = finalBlob.size;
      const reductionPercent =
        file.size > 0 ? Math.max(-100, ((file.size - finalSize) / file.size) * 100) : 0;

      onProgress?.(100, "Done");
      return {
        blob: finalBlob,
        size: finalSize,
        width: keepOriginal ? sourceCanvas.width : workingCanvas.width,
        height: keepOriginal ? sourceCanvas.height : workingCanvas.height,
        format: keepOriginal ? file.type || resolvedFormat : resolvedFormat,
        qualityUsed: keepOriginal ? 100 : Math.round(baseQuality * 100),
        iterations,
        targetBytes: null,
        targetStatus: keepOriginal ? "original_smaller" : "best_quality",
        reductionPercent,
        keptOriginal: keepOriginal,
        note: keepOriginal
          ? "Original file was already smaller than the re-encoded output."
          : undefined,
      };
    }

    // Mode 2: Target file size (max or approx)
    let currW = initW;
    let currH = initH;

    let bestUnderTarget: {
      blob: Blob;
      width: number;
      height: number;
      quality: number;
    } | null = null;

    let smallestOverall: {
      blob: Blob;
      width: number;
      height: number;
      quality: number;
    } | null = null;

    const recordSmallest = (blob: Blob, width: number, height: number, quality: number) => {
      if (!smallestOverall || blob.size < smallestOverall.blob.size) {
        smallestOverall = { blob, width, height, quality };
      }
    };

    const isLosslessPng = resolvedFormat === "image/png";

    for (let pass = 0; pass < MAX_RESIZE_PASSES; pass++) {
      const progressBase = 20 + Math.round((pass / MAX_RESIZE_PASSES) * 70);
      onProgress?.(
        progressBase,
        pass === 0 ? "Optimizing quality..." : `Resizing to ${currW}×${currH}...`
      );

      if (workingCanvas && workingCanvas !== sourceCanvas) {
        workingCanvas.width = 0;
        workingCanvas.height = 0;
      }
      workingCanvas = drawResized(sourceCanvas, currW, currH, resolvedFormat);

      if (isLosslessPng) {
        const blob = await canvasToBlob(workingCanvas, "image/png", 1);
        iterations++;
        recordSmallest(blob, currW, currH, 1);
        if (blob.size <= targetBytes) {
          bestUnderTarget = { blob, width: currW, height: currH, quality: 1 };
          break;
        }
      } else {
        // Binary search on quality for the current dimensions
        let lo = MIN_QUALITY;
        let hi = settings.targetMode === "approx" ? MAX_QUALITY : Math.max(baseQuality, 0.92);
        let passBestUnder: { blob: Blob; quality: number } | null = null;

        // First probe high end only on pass 0; on subsequent resize passes, probe mid-high
        const firstProbe = pass === 0 ? Math.min(hi, Math.max(baseQuality, 0.85)) : 0.72;
        const firstBlob = await canvasToBlob(workingCanvas, resolvedFormat, firstProbe);
        iterations++;
        recordSmallest(firstBlob, currW, currH, firstProbe);

        if (firstBlob.size <= targetBytes) {
          passBestUnder = { blob: firstBlob, quality: firstProbe };
          lo = firstProbe;
          // If already close enough (within 5% of target), stop searching
          if (firstBlob.size >= targetBytes * 0.95) {
            bestUnderTarget = { blob: firstBlob, width: currW, height: currH, quality: firstProbe };
            break;
          }
        } else {
          hi = firstProbe;
        }

        for (let step = 0; step < MAX_BINARY_SEARCH_STEPS; step++) {
          if (hi - lo < 0.02) break;
          const mid = (lo + hi) / 2;
          const blob = await canvasToBlob(workingCanvas, resolvedFormat, mid);
          iterations++;
          recordSmallest(blob, currW, currH, mid);

          if (blob.size <= targetBytes) {
            passBestUnder = { blob, quality: mid };
            lo = mid;
            if (blob.size >= targetBytes * 0.94) {
              break;
            }
          } else {
            hi = mid;
            // For approx mode, accept if within +4%
            if (settings.targetMode === "approx" && blob.size <= targetBytes * 1.04) {
              passBestUnder = { blob, quality: mid };
              break;
            }
          }
        }

        if (passBestUnder) {
          bestUnderTarget = {
            blob: passBestUnder.blob,
            width: currW,
            height: currH,
            quality: passBestUnder.quality,
          };
          break;
        }
      }

      // Still too large at minimum quality -> progressively reduce dimensions
      const longest = Math.max(currW, currH);
      if (longest <= MIN_DIMENSION_PX) {
        break;
      }

      const currentSize = (smallestOverall as { blob: Blob } | null)?.blob.size ?? targetBytes * 2;
      const ratio = Math.sqrt(targetBytes / Math.max(1, currentSize));
      const scaleFactor = Math.max(0.55, Math.min(0.84, ratio * 0.95));

      const nextW = Math.max(
        Math.round((currW / longest) * MIN_DIMENSION_PX),
        Math.round(currW * scaleFactor)
      );
      const nextH = Math.max(
        Math.round((currH / longest) * MIN_DIMENSION_PX),
        Math.round(currH * scaleFactor)
      );

      if (nextW === currW && nextH === currH) {
        break;
      }
      currW = Math.max(1, nextW);
      currH = Math.max(1, nextH);
    }

    const chosen = bestUnderTarget ?? smallestOverall!;
    const achievedTarget =
      settings.targetMode === "approx"
        ? chosen.blob.size <= targetBytes * 1.1
        : chosen.blob.size <= targetBytes;

    // Never return a larger file than original unless explicitly requested or edited
    const keepOriginal =
      !settings.allowLargerThanOriginal &&
      !hasEdits &&
      file.size < chosen.blob.size;

    const finalBlob = keepOriginal ? file : chosen.blob;
    const finalSize = finalBlob.size;
    const finalWidth = keepOriginal ? sourceCanvas.width : chosen.width;
    const finalHeight = keepOriginal ? sourceCanvas.height : chosen.height;
    const reductionPercent =
      file.size > 0 ? Math.max(-100, ((file.size - finalSize) / file.size) * 100) : 0;

    let targetStatus: TargetStatus;
    let note: string | undefined;

    if (keepOriginal) {
      targetStatus = file.size <= targetBytes ? "achieved" : "original_smaller";
      note = "Kept original because re-encoding produced a larger file.";
    } else if (achievedTarget) {
      targetStatus = "achieved";
    } else {
      targetStatus = "not_achieved";
      note = isLosslessPng
        ? "PNG is lossless and could not reach the target size. Try WebP or JPEG."
        : "Could not reach target even at minimum quality and dimensions.";
    }

    onProgress?.(100, achievedTarget ? "Target achieved" : "Done");

    return {
      blob: finalBlob,
      size: finalSize,
      width: finalWidth,
      height: finalHeight,
      format: keepOriginal ? file.type || resolvedFormat : resolvedFormat,
      qualityUsed: keepOriginal ? 100 : Math.round(chosen.quality * 100),
      iterations,
      targetBytes,
      targetStatus,
      reductionPercent,
      keptOriginal: keepOriginal,
      note,
    };
  } finally {
    if (workingCanvas && workingCanvas !== sourceCanvas) {
      workingCanvas.width = 0;
      workingCanvas.height = 0;
    }
    if (sourceCanvas) {
      sourceCanvas.width = 0;
      sourceCanvas.height = 0;
    }
  }
}
