"use client";

import { useCallback, useRef, type CSSProperties } from "react";
import styles from "@/components/hero/CinematicHero.module.css";
import {
  ScrollFrameCanvas,
  type ScrollFrameCanvasHandle,
} from "@/components/hero/ScrollFrameCanvas";
import { StaticHero } from "@/components/hero/StaticHero";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { useResponsiveSequence } from "@/hooks/useResponsiveSequence";
import { useScrollProgress } from "@/hooks/useScrollProgress";
import {
  HERO_SCROLL_DISTANCE,
  HERO_SEQUENCES,
} from "@/lib/videoConfig";

export type CinematicHeroProps = {
  /** Pinned scroll distance in pixels. Defaults to 2,200. */
  scrollDistance?: number;
  /** Optional class for section-level integration overrides. */
  className?: string;
  /** Accessible name for the film section. */
  ariaLabel?: string;
  /**
   * Optional page heading. Rendered visually hidden so the page keeps a
   * semantic H1 without adding any visible copy over the film.
   */
  heading?: string;
};

/**
 * A standalone full-bleed cinematic film hero.
 *
 * The component owns one sticky section, one canvas and one scroll timeline.
 * It has no visible navigation, copy, branding or dependency on any other
 * section, so it can be dropped into an existing Next.js page unchanged.
 */
export function CinematicHero({
  scrollDistance = HERO_SCROLL_DISTANCE,
  className,
  ariaLabel = "Cinematic film sequence",
  heading,
}: CinematicHeroProps) {
  const reducedMotion = useReducedMotion();

  if (reducedMotion) {
    return (
      <StaticHero
        className={className}
        ariaLabel={ariaLabel}
        heading={heading}
      />
    );
  }

  return (
    <ScrollHero
      scrollDistance={scrollDistance}
      className={className}
      ariaLabel={ariaLabel}
      heading={heading}
    />
  );
}

function ScrollHero({
  scrollDistance,
  className,
  ariaLabel,
  heading,
}: Required<Pick<CinematicHeroProps, "scrollDistance" | "ariaLabel">> &
  Pick<CinematicHeroProps, "className" | "heading">) {
  const sectionRef = useRef<HTMLElement>(null);
  const canvasRef = useRef<ScrollFrameCanvasHandle>(null);
  const { sequence } = useResponsiveSequence();

  const handleProgress = useCallback((progress: number) => {
    canvasRef.current?.setProgress(progress);
  }, []);

  const progressRef = useScrollProgress(
    sectionRef,
    scrollDistance,
    handleProgress,
  );

  const heroStyle = {
    height: `calc(100svh + ${scrollDistance}px)`,
    "--cinematic-poster-desktop": `url("${HERO_SEQUENCES.desktop.poster}")`,
    "--cinematic-poster-mobile": `url("${HERO_SEQUENCES.mobile.poster}")`,
  } as CSSProperties;

  return (
    <section
      ref={sectionRef}
      className={`cinematic-hero ${styles.hero}${className ? ` ${className}` : ""}`}
      style={heroStyle}
      aria-label={ariaLabel}
    >
      {heading ? <h1 className={styles.srOnly}>{heading}</h1> : null}
      <div className={styles.sticky}>
        <ScrollFrameCanvas
          ref={canvasRef}
          sequence={sequence}
          progressRef={progressRef}
        />
      </div>
    </section>
  );
}
