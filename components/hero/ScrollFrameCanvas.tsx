"use client";

import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
  type RefObject,
} from "react";
import styles from "@/components/hero/CinematicHero.module.css";
import {
  frameIndexForProgress,
  type HeroSequence,
} from "@/lib/frameManifest";
import { FrameSequence } from "@/lib/frameSequence";

export type ScrollFrameCanvasHandle = {
  setProgress: (progress: number) => void;
  redraw: () => void;
};

type ScrollFrameCanvasProps = {
  sequence: HeroSequence | null;
  progressRef: RefObject<number>;
};

type ActiveSequence = {
  sequence: HeroSequence;
  manager: FrameSequence;
};

type CanvasSize = {
  width: number;
  height: number;
  scaleX: number;
  scaleY: number;
};

const MAX_RENDER_PIXELS = 3_686_400; // 2560 × 1440
const INITIAL_OFFSETS = [0, 1, -1, 2, 3, 4];

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T | null> {
  return Promise.race([
    promise,
    new Promise<null>((resolve) => {
      window.setTimeout(() => resolve(null), ms);
    }),
  ]);
}

function connectionIsSlow(): boolean {
  const connection = (
    navigator as Navigator & {
      connection?: { saveData?: boolean; effectiveType?: string };
    }
  ).connection;
  if (!connection) return false;
  return Boolean(
    connection.saveData ||
      connection.effectiveType === "slow-2g" ||
      connection.effectiveType === "2g",
  );
}

function drawCover(
  ctx: CanvasRenderingContext2D,
  image: HTMLImageElement,
  width: number,
  height: number,
  focalX: number,
  focalY: number,
): void {
  const imageWidth = image.naturalWidth;
  const imageHeight = image.naturalHeight;
  if (!imageWidth || !imageHeight) return;

  const scale = Math.max(width / imageWidth, height / imageHeight);
  const drawWidth = imageWidth * scale;
  const drawHeight = imageHeight * scale;

  ctx.drawImage(
    image,
    (width - drawWidth) * focalX,
    (height - drawHeight) * focalY,
    drawWidth,
    drawHeight,
  );
}

function drawContain(
  ctx: CanvasRenderingContext2D,
  image: HTMLImageElement,
  width: number,
  height: number,
  focalX: number,
  focalY: number,
): void {
  const imageWidth = image.naturalWidth;
  const imageHeight = image.naturalHeight;
  if (!imageWidth || !imageHeight) return;

  const scale = Math.min(width / imageWidth, height / imageHeight);
  const drawWidth = imageWidth * scale;
  const drawHeight = imageHeight * scale;

  ctx.drawImage(
    image,
    (width - drawWidth) * focalX,
    (height - drawHeight) * focalY,
    drawWidth,
    drawHeight,
  );
}

/**
 * Canvas renderer for one film sequence.
 *
 * The component keeps a small decoded-frame window around the playhead, primes
 * the incoming neighbourhood, and draws only when the resolved frame changes.
 * It never checks out both source sequences at once.
 */
export const ScrollFrameCanvas = forwardRef<
  ScrollFrameCanvasHandle,
  ScrollFrameCanvasProps
>(function ScrollFrameCanvas({ sequence, progressRef }, ref) {
  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const activeRef = useRef<ActiveSequence | null>(null);
  const pendingRef = useRef<{
    manager: FrameSequence;
    sequenceId: string;
  } | null>(null);
  const tokenRef = useRef(0);
  const lastDrawnRef = useRef(-2);
  const lastTargetRef = useRef(-1);

  const sizeRef = useRef<CanvasSize>({
    width: 0,
    height: 0,
    scaleX: 1,
    scaleY: 1,
  });

  const [activeSequence, setActiveSequence] = useState<HeroSequence | null>(
    null,
  );

  const clearCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
  }, []);

  const renderFrame = useCallback(
    (image: HTMLImageElement, currentSequence: HeroSequence) => {
      const canvas = canvasRef.current;
      const size = sizeRef.current;
      if (!canvas || !size.width || !size.height) return;

      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      ctx.setTransform(size.scaleX, 0, 0, size.scaleY, 0, 0);
      ctx.clearRect(0, 0, size.width, size.height);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";

      if (currentSequence.fit === "contain") {
        drawContain(
          ctx,
          image,
          size.width,
          size.height,
          currentSequence.focalX,
          currentSequence.focalY,
        );
      } else {
        drawCover(
          ctx,
          image,
          size.width,
          size.height,
          currentSequence.focalX,
          currentSequence.focalY,
        );
      }
    },
    [],
  );

  const draw = useCallback(
    (force = false) => {
      const current = activeRef.current;
      if (!current) return;

      const target = frameIndexForProgress(
        progressRef.current ?? 0,
        current.sequence.count,
      );
      const nearest = current.manager.getNearest(target);
      const stage = stageRef.current;
      if (stage) stage.dataset.targetFrame = String(target + 1);

      if (!nearest) {
        if (lastDrawnRef.current !== -1) {
          clearCanvas();
          lastDrawnRef.current = -1;
          if (stage) stage.dataset.frame = "poster";
        }
        return;
      }

      if (!force && nearest.index === lastDrawnRef.current) return;

      renderFrame(nearest.image, current.sequence);
      lastDrawnRef.current = nearest.index;
      if (stage) stage.dataset.frame = String(nearest.index + 1);
    },
    [clearCanvas, progressRef, renderFrame],
  );

  const resize = useCallback(() => {
    const stage = stageRef.current;
    const canvas = canvasRef.current;
    if (!stage || !canvas) return;

    const width = stage.clientWidth;
    const height = stage.clientHeight;
    if (!width || !height) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const scale = Math.min(
      dpr,
      Math.sqrt(MAX_RENDER_PIXELS / (width * height)),
    );
    const pixelWidth = Math.max(1, Math.round(width * scale));
    const pixelHeight = Math.max(1, Math.round(height * scale));

    if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
      canvas.width = pixelWidth;
      canvas.height = pixelHeight;
    }

    sizeRef.current = {
      width,
      height,
      scaleX: pixelWidth / width,
      scaleY: pixelHeight / height,
    };

    draw(true);
  }, [draw]);

  const setProgress = useCallback(
    (progress: number) => {
      const current = activeRef.current;
      if (!current) return;

      const target = frameIndexForProgress(progress, current.sequence.count);
      if (target !== lastTargetRef.current) {
        const direction =
          lastTargetRef.current < 0 || target >= lastTargetRef.current ? 1 : -1;
        lastTargetRef.current = target;
        current.manager.setCursor(target);
        current.manager.preloadAround(target, direction);

        const stage = stageRef.current;
        if (stage) stage.dataset.targetFrame = String(target + 1);
      }

      draw(false);
    },
    [draw],
  );

  useImperativeHandle(
    ref,
    () => ({
      setProgress,
      redraw: () => draw(true),
    }),
    [setProgress, draw],
  );

  // Activate the first sequence, and cross-fade sequences on responsive change
  // only after a frame at the same normalized progress has been decoded.
  useEffect(() => {
    if (!sequence) return;

    const current = activeRef.current;
    if (current?.sequence.id === sequence.id) return;

    const token = ++tokenRef.current;
    let cancelled = false;
    const initial = current === null;

    if (!initial) current.manager.stopWarm();

    const manager = new FrameSequence(sequence, {
      cacheSize: sequence.cacheSize,
      onFrameReady: () => {
        if (tokenRef.current !== token) return;
        if (activeRef.current?.manager === manager) draw(false);
      },
    });

    pendingRef.current = { manager, sequenceId: sequence.id };

    const initialTarget = frameIndexForProgress(
      progressRef.current ?? 0,
      sequence.count,
    );
    manager.setCursor(initialTarget);

    const indices = [
      ...new Set(
        INITIAL_OFFSETS.map((offset) =>
          Math.max(0, Math.min(sequence.count - 1, initialTarget + offset)),
        ),
      ),
    ];

    const primeAll = Promise.all(
      indices.map((index) => manager.prime(index)),
    );

    void (async () => {
      await Promise.race([
        primeAll,
        new Promise((resolve) =>
          window.setTimeout(resolve, initial ? 1200 : 1800),
        ),
      ]);

      if (cancelled || tokenRef.current !== token) {
        manager.dispose();
        return;
      }

      // The viewer may have kept scrolling while the incoming film loaded.
      // Re-resolve the target against live progress before the swap.
      const target = frameIndexForProgress(
        progressRef.current ?? 0,
        sequence.count,
      );
      manager.setCursor(target);

      if (!manager.getCached(target) && target !== initialTarget) {
        await withTimeout(manager.prime(target), 1_200).catch(() => null);
        if (cancelled || tokenRef.current !== token) {
          manager.dispose();
          return;
        }
      }

      if (!manager.getCached(target)) {
        // No decoded frame is available yet: reveal the CSS poster rather than
        // leaving the previous sequence's canvas on screen.
        clearCanvas();
        lastDrawnRef.current = -1;
      }

      const previous = activeRef.current;
      activeRef.current = { sequence, manager };
      pendingRef.current = null;
      lastDrawnRef.current = -2;
      lastTargetRef.current = -1;
      setActiveSequence(sequence);

      resize();
      setProgress(progressRef.current ?? 0);

      if (previous && previous.manager !== manager) {
        previous.manager.dispose();
      }

      window.setTimeout(() => {
        if (cancelled || tokenRef.current !== token) return;
        if (!connectionIsSlow()) manager.startWarm();
      }, 600);
    })();

    return () => {
      cancelled = true;
      if (tokenRef.current === token) tokenRef.current += 1;
      if (pendingRef.current?.manager === manager) {
        manager.dispose();
        pendingRef.current = null;
      }
    };
  }, [clearCanvas, draw, progressRef, resize, sequence, setProgress]);

  // Keep the backing resolution in sync with viewport and DPR changes.
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;

    resize();

    let frame = 0;
    const schedule = () => {
      if (frame) return;
      frame = window.requestAnimationFrame(() => {
        frame = 0;
        resize();
      });
    };

    const observer = new ResizeObserver(schedule);
    observer.observe(stage);
    window.addEventListener("resize", schedule);
    window.addEventListener("orientationchange", schedule);

    return () => {
      if (frame) window.cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener("resize", schedule);
      window.removeEventListener("orientationchange", schedule);
    };
  }, [resize]);

  useEffect(() => {
    return () => {
      tokenRef.current += 1;
      activeRef.current?.manager.dispose();
      pendingRef.current?.manager.dispose();
      activeRef.current = null;
      pendingRef.current = null;
    };
  }, []);

  return (
    <div
      ref={stageRef}
      className={`${styles.stage}${activeSequence?.fit === "contain" ? ` ${styles.stageContain}` : ""}`}
      data-sequence={activeSequence?.id ?? "pending"}
      data-fit={activeSequence?.fit ?? "pending"}
    >
      <canvas ref={canvasRef} className={styles.canvas} aria-hidden="true" />
    </div>
  );
});
