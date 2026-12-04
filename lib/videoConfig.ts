import desktopManifest from "@/lib/generated/desktop.json";
import mobileManifest from "@/lib/generated/mobile.json";
import type {
  FrameManifest,
  HeroSequence,
  SequenceKey,
} from "@/lib/frameManifest";

/**
 * The scrub distance is a fixed pixel value rather than a viewport-height
 * multiple. That makes normalized progress invariant when the viewport is
 * resized or when the active sequence changes. 2,200px / 182 frames ≈ 12px
 * of scroll per frame.
 */
export const HERO_SCROLL_DISTANCE = 2200;

export const HERO_SEQUENCES: Record<SequenceKey, HeroSequence> = {
  desktop: {
    ...(desktopManifest as FrameManifest),
    id: "desktop",
    fit: "cover",
    focalX: 0.5,
    focalY: 0.5,
    cacheSize: 12,
  },
  mobile: {
    ...(mobileManifest as FrameManifest),
    id: "mobile",
    fit: "contain",
    focalX: 0.5,
    focalY: 0.5,
    cacheSize: 10,
  },
};

/**
 * Portrait phones and portrait tablets get the 4:5 film. Landscape phones,
 * landscape tablets and desktops get the 16:9 cut. Using orientation (rather
 * than width alone) prevents a rotated phone from receiving the vertical film.
 */
export const MOBILE_SEQUENCE_QUERY =
  "(orientation: portrait) and (max-width: 1024px)";

export function sequenceForViewport(width: number, height: number): SequenceKey {
  return width <= 1024 && height > width ? "mobile" : "desktop";
}

export function sequenceForMediaQuery(): SequenceKey {
  if (typeof window === "undefined") return "desktop";
  return window.matchMedia(MOBILE_SEQUENCE_QUERY).matches
    ? "mobile"
    : "desktop";
}
