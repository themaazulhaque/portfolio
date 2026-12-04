"use client";

import { useSyncExternalStore } from "react";
import type { HeroSequence, SequenceKey } from "@/lib/frameManifest";
import {
  HERO_SEQUENCES,
  MOBILE_SEQUENCE_QUERY,
} from "@/lib/videoConfig";

function subscribe(callback: () => void): () => void {
  const media = window.matchMedia(MOBILE_SEQUENCE_QUERY);
  media.addEventListener("change", callback);
  return () => media.removeEventListener("change", callback);
}

function getSnapshot(): SequenceKey {
  return window.matchMedia(MOBILE_SEQUENCE_QUERY).matches
    ? "mobile"
    : "desktop";
}

function getServerSnapshot(): SequenceKey | null {
  return null;
}

export type ResponsiveSequence = {
  /** `null` until the client has selected the correct source. */
  key: SequenceKey | null;
  sequence: HeroSequence | null;
  isMobile: boolean;
};

/**
 * Portrait phones and portrait tablets get the 4:5 mobile film.
 * Everything landscape — including tablets and phones — gets the 16:9 cut.
 */
export function useResponsiveSequence(): ResponsiveSequence {
  const key = useSyncExternalStore(
    subscribe,
    getSnapshot,
    getServerSnapshot,
  );

  return {
    key,
    sequence: key ? HERO_SEQUENCES[key] : null,
    isMobile: key === "mobile",
  };
}
