import styles from "@/components/hero/CinematicHero.module.css";
import { HERO_SEQUENCES, MOBILE_SEQUENCE_QUERY } from "@/lib/videoConfig";

type StaticHeroProps = {
  className?: string;
  ariaLabel?: string;
  heading?: string;
};

/**
 * Reduced-motion presentation: the first frame, full-bleed, with no canvas or
 * scroll timeline. The poster is the source film's first frame.
 */
export function StaticHero({
  className,
  ariaLabel = "Cinematic film still",
  heading,
}: StaticHeroProps) {
  const desktop = HERO_SEQUENCES.desktop;
  const mobile = HERO_SEQUENCES.mobile;

  return (
    <section
      className={`cinematic-hero ${styles.static}${className ? ` ${className}` : ""}`}
      aria-label={ariaLabel}
    >
      {heading ? <h1 className={styles.srOnly}>{heading}</h1> : null}
      <picture className={styles.picture}>
        <source
          media={MOBILE_SEQUENCE_QUERY}
          srcSet={mobile.poster}
          type="image/webp"
        />
        <source
          media={MOBILE_SEQUENCE_QUERY}
          srcSet={mobile.posterFallback}
          type="image/jpeg"
        />
        <source srcSet={desktop.poster} type="image/webp" />
        <img
          className={styles.image}
          src={desktop.posterFallback}
          alt=""
          fetchPriority="high"
          decoding="async"
        />
      </picture>
    </section>
  );
}
