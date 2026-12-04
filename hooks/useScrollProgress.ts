"use client";

import { useEffect, useRef, type RefObject } from "react";
import { clamp } from "@/lib/frameManifest";

/**
 * Returns a mutable ref containing the hero's normalized 0–1 progress.
 *
 * The distance is a fixed pixel value, so resizing the viewport does not alter
 * the normalized value. Only the progress ref changes while scrolling; no
 * React state is updated per frame.
 */
export function useScrollProgress(
  sectionRef: RefObject<HTMLElement | null>,
  scrollDistance: number,
  onProgress: (progress: number) => void,
): RefObject<number> {
  const progressRef = useRef(0);
  const callbackRef = useRef(onProgress);

  useEffect(() => {
    callbackRef.current = onProgress;
  }, [onProgress]);

  useEffect(() => {
    const section = sectionRef.current;
    if (!section) return;

    let frame = 0;

    const measure = () => {
      frame = 0;

      const rect = section.getBoundingClientRect();
      const next =
        Math.round(clamp(-rect.top / Math.max(1, scrollDistance)) * 10_000) /
        10_000;

      if (next !== progressRef.current) {
        progressRef.current = next;
        callbackRef.current(next);
      }
    };

    const schedule = () => {
      if (frame) return;
      frame = window.requestAnimationFrame(measure);
    };

    measure();
    // The canvas still needs one initial draw when progress begins at 0.
    callbackRef.current(progressRef.current);

    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    window.addEventListener("pageshow", schedule);
    const resizeObserver = new ResizeObserver(schedule);
    resizeObserver.observe(section);

    return () => {
      if (frame) window.cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      window.removeEventListener("pageshow", schedule);
      resizeObserver.disconnect();
    };
  }, [sectionRef, scrollDistance]);

  return progressRef;
}
