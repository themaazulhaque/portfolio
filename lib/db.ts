import 'server-only';
import mongoose from 'mongoose';

const MONGODB_URI = process.env.MONGODB_URI ?? '';

// Augment globalThis to persist connection across hot-reloads in development
declare global {
  var _mongooseCache: {
    conn: typeof mongoose | null;
    promise: Promise<typeof mongoose> | null;
    owner: typeof mongoose | null;
  };
}

const cached = globalThis._mongooseCache ?? { conn: null, promise: null, owner: null };
globalThis._mongooseCache = cached;

/**
 * Connects the *local* mongoose instance and returns it.
 *
 * In Next.js dev (Turbopack) server actions compile into a separate bundle that
 * receives its own `mongoose` module instance, while the RSC bundle populates
 * the globalThis cache with a different instance. Reusing that cached
 * connection while querying through the local (disconnected) instance throws
 * "Connection closed." — so the cache is only reused for the instance that
 * created it.
 */
export async function connectDB(): Promise<typeof mongoose> {
  if (!MONGODB_URI) {
    throw new Error('Database connection is not configured.');
  }

  // This instance is already connected — nothing to do.
  if (mongoose.connection.readyState === 1) {
    return mongoose;
  }

  // The cached promise belongs to the mongoose instance that created it. A
  // different instance (e.g. a separate dev bundle) must open its own
  // connection. `conn` is still null while connecting, so it must not be
  // treated as foreign: doing that reset the in-flight promise on every
  // concurrent request and let queries run before the connection was ready
  // (`bufferCommands = false`), which briefly blanked the site on cold starts.
  if (cached.owner !== mongoose) {
    cached.promise = null;
    cached.conn = null;
    cached.owner = mongoose;
  }

  // Concurrent callers await the same promise, which resolves only once the
  // connection is ready. This also covers the "connecting" state.
  if (!cached.promise) {
    cached.promise = mongoose.connect(MONGODB_URI, {
      bufferCommands: false,
      serverSelectionTimeoutMS: 5000,
    });
  }

  try {
    cached.conn = await cached.promise;
  } catch (e) {
    cached.promise = null;
    cached.conn = null;
    throw e;
  }

  return mongoose;
}
