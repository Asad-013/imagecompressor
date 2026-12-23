import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import { CompressionSettings, ImageItem } from "@/types/image";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatBytes(bytes: number, decimals = 1): string {
  if (!Number.isFinite(bytes) || bytes < 0) return "0 B";
  if (bytes === 0) return "0 B";
  const k = 1024;
  const dm = Math.max(0, decimals);
  const sizes = ["B", "KB", "MB", "GB"];
  const i = Math.min(Math.floor(Math.log(bytes) / Math.log(k)), sizes.length - 1);
  const value = bytes / Math.pow(k, i);
  return `${value.toFixed(i === 0 ? 0 : dm)} ${sizes[i]}`;
}

export function getTargetBytes(settings: CompressionSettings): number | null {
  if (settings.targetMode === "best_quality") return null;
  const val = Number(settings.targetSizeValue);
  if (!Number.isFinite(val) || val <= 0) return null;
  return Math.round(val * (settings.targetSizeUnit === "MB" ? 1024 * 1024 : 1024));
}

export function formatToExtension(mimeType: string): string {
  switch (mimeType) {
    case "image/webp":
      return "webp";
    case "image/jpeg":
      return "jpg";
    case "image/png":
      return "png";
    default:
      return "jpg";
  }
}

export function formatLabel(mimeType: string): string {
  switch (mimeType) {
    case "image/webp":
      return "WebP";
    case "image/jpeg":
      return "JPEG";
    case "image/png":
      return "PNG";
    default:
      return mimeType.replace("image/", "").toUpperCase();
  }
}

function sanitizeFilenamePart(part: string): string {
  return part
    .replace(/[\\/:*?"<>|\u0000-\u001f]/g, "_")
    .replace(/\.\.+/g, ".")
    .trim();
}

export function buildOutputFilename(
  originalName: string,
  outputMime: string,
  settings: CompressionSettings
): string {
  const dotIdx = originalName.lastIndexOf(".");
  const rawBase = dotIdx > 0 ? originalName.slice(0, dotIdx) : originalName;
  const baseName = sanitizeFilenamePart(rawBase) || "image";
  const ext = formatToExtension(outputMime);
  const prefix = sanitizeFilenamePart(settings.filenamePrefix || "");
  const suffix = sanitizeFilenamePart(settings.filenameSuffix || "");
  if (settings.preserveFilename && !prefix && !suffix) {
    return `${baseName}.${ext}`;
  }
  return `${prefix}${baseName}${suffix}.${ext}`;
}

export function makeUniqueFilename(name: string, usedNames: Set<string>): string {
  if (!usedNames.has(name.toLowerCase())) {
    usedNames.add(name.toLowerCase());
    return name;
  }
  const dotIdx = name.lastIndexOf(".");
  const base = dotIdx > 0 ? name.slice(0, dotIdx) : name;
  const ext = dotIdx > 0 ? name.slice(dotIdx) : "";
  let counter = 1;
  while (usedNames.has(`${base}_${counter}${ext}`.toLowerCase())) {
    counter++;
  }
  const unique = `${base}_${counter}${ext}`;
  usedNames.add(unique.toLowerCase());
  return unique;
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function generateCsvReport(items: ImageItem[]): string {
  const headers = [
    "Filename",
    "Original Size",
    "Final Size",
    "Original Dimensions",
    "Final Dimensions",
    "Reduction %",
    "Target Status",
  ];
  const rows = items
    .filter((item) => item.status === "done" && item.result)
    .map((item) => {
      const r = item.result!;
      const statusLabel =
        r.targetStatus === "achieved"
          ? "Target achieved"
          : r.targetStatus === "original_smaller"
            ? "Original already smaller"
            : r.targetStatus === "best_quality"
              ? "Best quality"
              : "Target not reached";
      return [
        r.outputName,
        formatBytes(item.originalSize),
        formatBytes(r.size),
        `${item.originalWidth}x${item.originalHeight}`,
        `${r.width}x${r.height}`,
        `${r.reductionPercent.toFixed(1)}%`,
        statusLabel,
      ]
        .map((cell) => {
          const str = String(cell);
          // Mitigate CSV formula injection (CWE-1236)
          const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
          return `"${safe.replace(/"/g, '""')}"`;
        })
        .join(",");
    });
  return [headers.join(","), ...rows].join("\n");
}

let cachedWebPSupport: boolean | null = null;

export function detectWebPSupport(): boolean {
  if (typeof document === "undefined") return true;
  if (cachedWebPSupport !== null) return cachedWebPSupport;
  try {
    const canvas = document.createElement("canvas");
    canvas.width = 1;
    canvas.height = 1;
    cachedWebPSupport = canvas.toDataURL("image/webp").startsWith("data:image/webp");
  } catch {
    cachedWebPSupport = false;
  }
  return cachedWebPSupport;
}

export function resolveOutputFormat(
  settings: CompressionSettings,
  originalType: string
): "image/webp" | "image/jpeg" | "image/png" {
  if (settings.outputFormat !== "auto") {
    return settings.outputFormat;
  }
  const targetBytes = getTargetBytes(settings);
  const webpOk = detectWebPSupport();
  // For very small target sizes, strongly prefer WebP or JPEG over PNG
  if (targetBytes !== null && targetBytes <= 150 * 1024) {
    return webpOk ? "image/webp" : "image/jpeg";
  }
  if (originalType === "image/png" && targetBytes === null) {
    return webpOk ? "image/webp" : "image/png";
  }
  return webpOk ? "image/webp" : "image/jpeg";
}

export function isSupportedImageFile(file: File): boolean {
  const type = (file.type || "").toLowerCase();
  if (
    type === "image/jpeg" ||
    type === "image/png" ||
    type === "image/webp" ||
    type === "image/bmp" ||
    type === "image/x-ms-bmp" ||
    type === "image/heic" ||
    type === "image/heif"
  ) {
    return true;
  }
  const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
  return ["jpg", "jpeg", "png", "webp", "bmp", "heic", "heif"].includes(ext);
}

export function getImageDimensions(
  file: File
): Promise<{ width: number; height: number; thumbnailUrl: string }> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      resolve({
        width: img.naturalWidth,
        height: img.naturalHeight,
        thumbnailUrl: url,
      });
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Could not decode image"));
    };
    img.src = url;
  });
}
