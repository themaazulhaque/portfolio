export type SequenceKey = "desktop" | "mobile";

export type FrameManifest = {
  key: string;
  role: string;
  source: string;
  sourceBytes: number;
  sourceWidth: number;
  sourceHeight: number;
  width: number;
  height: number;
  aspectRatio: number;
  fps: number;
  duration: number;
  count: number;
  framePattern: string;
  poster: string;
  posterFallback: string;
  lqip: string;
  encoding: {
    format: string;
    quality: number;
    effort: number;
  };
  totalFrameBytes: number;
  totalPosterBytes: number;
  totalBytes: number;
  generatedAt: string;
};

export type HeroSequence = FrameManifest & {
  id: SequenceKey;
  fit: "cover" | "contain";
  focalX: number;
  focalY: number;
  cacheSize: number;
};

export type LoadedFrame = {
  image: HTMLImageElement;
  index: number;
};

export function frameUrl(manifest: FrameManifest, index: number): string {
  const clamped = Math.max(0, Math.min(manifest.count - 1, Math.round(index)));
  const frame = String(clamped + 1).padStart(4, "0");
  return manifest.framePattern.replace("{frame}", frame);
}

export function clamp(value: number, min = 0, max = 1): number {
  return Math.min(max, Math.max(min, value));
}

export function frameIndexForProgress(
  progress: number,
  totalFrames: number,
): number {
  if (totalFrames <= 1) return 0;
  return Math.round(clamp(progress) * (totalFrames - 1));
}
