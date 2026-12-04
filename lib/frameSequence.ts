import {
  frameUrl,
  type FrameManifest,
  type LoadedFrame,
} from "@/lib/frameManifest";

const LOAD_TIMEOUT_MS = 15_000;

type FrameSequenceOptions = {
  cacheSize: number;
  onFrameReady?: (index: number) => void;
};

export function loadImageElement(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.decoding = "async";

    let settled = false;
    const timer = window.setTimeout(() => {
      if (settled) return;
      settled = true;
      image.onload = null;
      image.onerror = null;
      image.src = "";
      reject(new Error(`Timed out loading ${url}`));
    }, LOAD_TIMEOUT_MS);

    const cleanup = () => {
      window.clearTimeout(timer);
      image.onload = null;
      image.onerror = null;
    };

    image.onload = () => {
      if (settled) return;
      if (typeof image.decode === "function") {
        image
          .decode()
          .then(() => {
            if (settled) return;
            settled = true;
            cleanup();
            resolve(image);
          })
          .catch((error) => {
            if (settled) return;
            settled = true;
            cleanup();
            reject(error);
          });
      } else {
        settled = true;
        cleanup();
        resolve(image);
      }
    };

    image.onerror = () => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(new Error(`Failed to load ${url}`));
    };

    image.src = url;
  });
}

/**
 * A bounded, decoded-image cache for one film sequence.
 *
 * High-priority frames are loaded with `prime()` and kept in a small LRU-ish
 * window around the current frame. A separate low-priority warm queue fills the
 * browser's HTTP cache without retaining hundreds of decoded 1080p bitmaps.
 */
export class FrameSequence {
  readonly manifest: FrameManifest;

  private cache = new Map<number, HTMLImageElement>();
  private inflight = new Map<number, Promise<HTMLImageElement | null>>();
  private failed = new Set<number>();
  private cacheSize: number;
  private cursor = 0;
  private disposed = false;
  private onFrameReady?: (index: number) => void;

  private warmQueue: number[] = [];
  private warmActive = 0;
  private warmConcurrency = 2;
  private warmImages = new Set<HTMLImageElement>();
  private warmed = new Set<number>();
  private warmStarted = false;

  constructor(manifest: FrameManifest, options: FrameSequenceOptions) {
    this.manifest = manifest;
    this.cacheSize = options.cacheSize;
    this.onFrameReady = options.onFrameReady;
  }

  setCursor(index: number): void {
    const clamped = Math.max(0, Math.min(this.manifest.count - 1, index));
    if (clamped === this.cursor) return;
    this.cursor = clamped;
    this.evict();
  }

  getCached(index: number): HTMLImageElement | undefined {
    return this.cache.get(index);
  }

  getNearest(index: number): LoadedFrame | null {
    const direct = this.cache.get(index);
    if (direct) return { image: direct, index };

    let best: LoadedFrame | null = null;
    let bestDistance = Number.POSITIVE_INFINITY;
    for (const [frameIndex, image] of this.cache) {
      const distance = Math.abs(frameIndex - index);
      if (distance < bestDistance) {
        bestDistance = distance;
        best = { image, index: frameIndex };
      }
    }
    return best;
  }

  /** Load a frame with high priority. The result is retained in the cache. */
  prime(index: number): Promise<HTMLImageElement | null> {
    if (this.disposed) return Promise.resolve(null);
    const clamped = Math.max(0, Math.min(this.manifest.count - 1, index));

    const cached = this.cache.get(clamped);
    if (cached) return Promise.resolve(cached);
    if (this.failed.has(clamped)) return Promise.resolve(null);

    const existing = this.inflight.get(clamped);
    if (existing) return existing;

    const promise = loadImageElement(frameUrl(this.manifest, clamped))
      .then((image) => {
        if (this.disposed) return null;
        this.cache.set(clamped, image);
        this.evict();
        this.onFrameReady?.(clamped);
        return image;
      })
      .catch(() => {
        this.failed.add(clamped);
        return null;
      })
      .finally(() => {
        this.inflight.delete(clamped);
      });

    this.inflight.set(clamped, promise);
    return promise;
  }

  /** Kick off the immediate neighbourhood of the current frame. */
  preloadAround(index: number, direction: number): void {
    if (this.disposed) return;
    const step = direction < 0 ? -1 : 1;
    void this.prime(index);

    // During a fast fling the target can change every few pixels. Cap the
    // number of neighbours in flight so a burst of scroll cannot queue
    // hundreds of requests and starve the frame the viewer is actually on.
    const neighbours = [index + step, index + step * 2, index - step];
    for (const neighbour of neighbours) {
      if (this.inflight.size >= 5) break;
      void this.prime(neighbour);
    }
  }

  /** Stop background prefetching without discarding already decoded frames. */
  stopWarm(): void {
    this.warmQueue = [];
    this.warmStarted = false;
  }

  /**
   * Warm the HTTP cache in a spiral around the current frame, then across the
   * rest of the sequence. This never retains more than `cacheSize` decoded
   * frames; the warm images are released as soon as they load.
   */
  startWarm(): void {
    if (this.warmStarted || this.disposed) return;
    this.warmStarted = true;

    const count = this.manifest.count;
    const queue: number[] = [];
    const seen = new Set<number>();
    const push = (index: number) => {
      if (index < 0 || index >= count || seen.has(index)) return;
      seen.add(index);
      queue.push(index);
    };

    push(this.cursor);
    for (let distance = 1; distance < count; distance += 1) {
      push(this.cursor + distance);
      push(this.cursor - distance);
      if (queue.length === count) break;
    }

    this.warmQueue = queue;
    this.pumpWarm();
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.warmQueue = [];
    this.warmStarted = false;

    for (const image of this.warmImages) {
      image.onload = null;
      image.onerror = null;
      image.src = "";
    }
    this.warmImages.clear();

    for (const image of this.cache.values()) {
      image.onload = null;
      image.onerror = null;
      image.src = "";
    }
    this.cache.clear();
    this.inflight.clear();
    this.failed.clear();
    this.warmed.clear();
  }

  private pumpWarm(): void {
    if (this.disposed) return;

    while (this.warmActive < this.warmConcurrency && this.warmQueue.length > 0) {
      const index = this.warmQueue.shift();
      if (index === undefined) break;
      if (
        this.cache.has(index) ||
        this.inflight.has(index) ||
        this.warmed.has(index) ||
        this.failed.has(index)
      ) {
        continue;
      }

      this.warmed.add(index);
      this.warmActive += 1;

      const image = new Image();
      this.warmImages.add(image);

      let done = false;
      const finish = () => {
        if (done) return;
        done = true;
        this.warmActive -= 1;
        this.warmImages.delete(image);
        image.onload = null;
        image.onerror = null;
        this.pumpWarm();
      };

      image.onload = finish;
      image.onerror = finish;
      image.decoding = "async";
      image.src = frameUrl(this.manifest, index);
    }
  }

  private evict(): void {
    if (this.cache.size <= this.cacheSize) return;

    const byDistance = [...this.cache.keys()].sort(
      (a, b) => Math.abs(b - this.cursor) - Math.abs(a - this.cursor),
    );

    while (this.cache.size > this.cacheSize && byDistance.length > 0) {
      const index = byDistance.shift();
      if (index === undefined) break;
      const image = this.cache.get(index);
      if (!image) continue;
      image.onload = null;
      image.onerror = null;
      // Drop the decoded bitmap; a later prime can restore it from HTTP cache.
      image.src = "";
      this.cache.delete(index);
    }
  }
}
