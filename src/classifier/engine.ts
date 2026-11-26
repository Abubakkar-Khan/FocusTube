import { getCachedClassification, putCachedClassification } from '../shared/indexedDb';
import { MODEL_VERSION } from '../shared/taxonomy';
import type { ClassificationResult, VideoMetadata } from '../shared/types';
import { classifyVideoMetadata } from './taxonomyModel';

const memoryCache = new Map<string, ClassificationResult>();
const inFlight = new Map<string, Promise<ClassificationResult>>();

function cacheKey(metadata: VideoMetadata): string {
  // Include title hash/prefix in case YouTube recycles a container or updates title
  return `${metadata.videoId}:${metadata.title.slice(0, 48)}:${metadata.isShort ? '1' : '0'}`;
}

export async function classifyVideo(metadata: VideoMetadata): Promise<ClassificationResult> {
  const key = cacheKey(metadata);
  const mem = memoryCache.get(key);
  if (mem) {
    return mem;
  }

  const pending = inFlight.get(key);
  if (pending) {
    return pending;
  }

  const task = (async () => {
    // Check IndexedDB cache first
    if (metadata.videoId && !metadata.videoId.startsWith('tmp_')) {
      const dbHit = await getCachedClassification(metadata.videoId, MODEL_VERSION);
      if (dbHit && dbHit.signals.shorts === (metadata.isShort ? 1 : 0)) {
        memoryCache.set(key, dbHit);
        return dbHit;
      }
    }

    // Yield to main thread so scrolling/UI stays completely responsive
    await new Promise<void>((resolve) => setTimeout(resolve, 0));

    const result = classifyVideoMetadata(metadata);
    memoryCache.set(key, result);

    if (metadata.videoId && !metadata.videoId.startsWith('tmp_')) {
      void putCachedClassification(result);
    }

    return result;
  })();

  inFlight.set(key, task);
  try {
    return await task;
  } finally {
    inFlight.delete(key);
  }
}

export function clearMemoryCache(): void {
  memoryCache.clear();
}
