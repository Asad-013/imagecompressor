export type TargetUnit = "KB" | "MB";

export type TargetMode = "max" | "approx" | "best_quality";

export type OutputFormat = "auto" | "image/webp" | "image/jpeg" | "image/png";

export type QualityPreset = "maximum" | "aggressive" | "balanced" | "high" | "custom";

export type ResolutionPreset =
  | "original"
  | "1920"
  | "1280"
  | "1024"
  | "800"
  | "600"
  | "400"
  | "custom";

export type CompressionStatus =
  | "pending"
  | "queued"
  | "processing"
  | "done"
  | "failed"
  | "cancelled";

export type TargetStatus =
  | "achieved"
  | "not_achieved"
  | "original_smaller"
  | "best_quality"
  | "pending";

export interface CropArea {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface CropSettings {
  croppedAreaPixels: CropArea | null;
  rotation: number; // degrees: 0, 90, 180, 270
  zoom: number;
  aspect: number | null; // null = free crop
  aspectLabel?: string;
}

export interface CompressionSettings {
  targetSizeValue: number;
  targetSizeUnit: TargetUnit;
  targetMode: TargetMode;
  outputFormat: OutputFormat;
  qualityPreset: QualityPreset;
  customQuality: number; // 1-100
  resolutionPreset: ResolutionPreset;
  customWidth: number | null;
  customHeight: number | null;
  maintainAspectRatio: boolean;
  allowLargerThanOriginal: boolean;
  filenamePrefix: string;
  filenameSuffix: string;
  preserveFilename: boolean;
  includeCsvInZip: boolean;
}

export interface ImageItem {
  id: string;
  file: File;
  name: string;
  originalSize: number;
  originalType: string;
  originalWidth: number;
  originalHeight: number;
  thumbnailUrl: string;
  selected: boolean;
  status: CompressionStatus;
  progress: number; // 0-100
  stageText?: string;
  crop: CropSettings | null;
  result?: CompressionResult;
  error?: string;
}

export interface CompressionResult {
  blob: Blob;
  url: string;
  size: number;
  width: number;
  height: number;
  format: string;
  qualityUsed: number;
  iterations: number;
  targetBytes: number | null;
  targetStatus: TargetStatus;
  reductionPercent: number;
  outputName: string;
  keptOriginal: boolean;
  note?: string;
}

export type SortOption = "name" | "originalSize" | "compressedSize" | "reduction";
export type FilterOption = "all" | "achieved" | "not_achieved" | "failed" | "pending";

export interface BatchStats {
  total: number;
  processed: number;
  failed: number;
  pending: number;
  processing: number;
  totalOriginalSize: number;
  totalCompressedSize: number;
  totalSavedBytes: number;
  averageReduction: number;
  achievedCount: number;
  notAchievedCount: number;
  originalSmallerCount: number;
}

export interface WorkerCompressPayload {
  id: string;
  file: File;
  settings: CompressionSettings;
  crop: CropSettings | null;
  resolvedFormat: "image/webp" | "image/jpeg" | "image/png";
}

export interface WorkerProgressMessage {
  type: "progress";
  id: string;
  progress: number;
  stageText: string;
}

export interface WorkerDoneMessage {
  type: "done";
  id: string;
  buffer: ArrayBuffer;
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

export interface WorkerErrorMessage {
  type: "error";
  id: string;
  error: string;
}

export type WorkerOutboundMessage =
  | WorkerProgressMessage
  | WorkerDoneMessage
  | WorkerErrorMessage;
