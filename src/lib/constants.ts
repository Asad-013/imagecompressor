import { CompressionSettings } from "@/types/image";

export const STORAGE_KEY = "pixelshrink_settings_v1";

export const TARGET_SIZE_PRESETS_KB = [20, 30, 40, 50, 75, 100, 150, 200] as const;

export const QUALITY_PRESET_VALUES: Record<
  Exclude<CompressionSettings["qualityPreset"], "custom">,
  { label: string; description: string; value: number }
> = {
  maximum: {
    label: "Maximum",
    description: "Smallest file size, noticeable quality loss",
    value: 35,
  },
  aggressive: {
    label: "Aggressive",
    description: "Strong compression for strict limits",
    value: 55,
  },
  balanced: {
    label: "Balanced",
    description: "Good balance of size and quality",
    value: 75,
  },
  high: {
    label: "High Quality",
    description: "Minimal visible artifacts",
    value: 90,
  },
};

export const RESOLUTION_PRESETS: Array<{
  value: CompressionSettings["resolutionPreset"];
  label: string;
}> = [
  { value: "original", label: "Original" },
  { value: "1920", label: "1920 px" },
  { value: "1280", label: "1280 px" },
  { value: "1024", label: "1024 px" },
  { value: "800", label: "800 px" },
  { value: "600", label: "600 px" },
  { value: "400", label: "400 px" },
  { value: "custom", label: "Custom" },
];

export const CROP_ASPECT_PRESETS: Array<{
  label: string;
  value: number | null;
  hint?: string;
}> = [
  { label: "Free", value: null },
  { label: "BD Photo (300×300)", value: 1, hint: "300×300 px" },
  { label: "BD Sign (300×80)", value: 300 / 80, hint: "300×80 px" },
  { label: "1:1", value: 1, hint: "Square" },
  { label: "3:4", value: 3 / 4, hint: "Portrait" },
  { label: "4:3", value: 4 / 3, hint: "Landscape" },
  { label: "16:9", value: 16 / 9, hint: "Widescreen" },
  { label: "Passport", value: 35 / 45, hint: "35×45 mm" },
];

export const BD_GOVT_RESIZE_PRESETS = [
  {
    id: "bd-photo",
    label: "BD Photo",
    dimensions: "300×300 px",
    width: 300,
    height: 300,
    suggestedTargetKb: 100,
    hint: "Profile picture (exact 300×300)",
  },
  {
    id: "bd-sign",
    label: "BD Sign",
    dimensions: "300×80 px",
    width: 300,
    height: 80,
    suggestedTargetKb: 60,
    hint: "Signature (exact 300×80)",
  },
] as const;

export const ACCEPTED_IMAGE_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/bmp",
  "image/heic",
  "image/heif",
  "image/x-ms-bmp",
];

export const DEFAULT_SETTINGS: CompressionSettings = {
  targetSizeValue: 50,
  targetSizeUnit: "KB",
  targetMode: "max",
  outputFormat: "auto",
  qualityPreset: "aggressive",
  customQuality: 75,
  resolutionPreset: "original",
  customWidth: null,
  customHeight: null,
  maintainAspectRatio: true,
  allowLargerThanOriginal: false,
  filenamePrefix: "",
  filenameSuffix: "",
  preserveFilename: true,
  includeCsvInZip: false,
};

export const MIN_DIMENSION_PX = 64;
export const MIN_QUALITY = 0.05;
export const MAX_QUALITY = 0.98;
export const MAX_BINARY_SEARCH_STEPS = 8;
export const MAX_RESIZE_PASSES = 10;
