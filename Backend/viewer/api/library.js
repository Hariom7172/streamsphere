import { get, put, BlobPreconditionFailedError } from "@vercel/blob";
import { libraryHandler } from "../library.js";

// Never serve these documents via the public CDN. A stale read could revive a logged-out session.
const store = {
  async read(key) {
    // Conditional writes need the stored object's ETag, including for large, compressible banners.
    const result = await get(key, {
      access: "private", useCache: false, headers: { "Accept-Encoding": "identity" },
    });
    if (!result) return null;
    if (result.statusCode !== 200 || !result.blob.etag) throw new Error("Storage read failed");
    return { value: await new Response(result.stream).json(), version: result.blob.etag };
  },
  async write(key, value, version, changes) {
    const commit = () => this.persist(key, value, version);
    if (changes && (changes.avatar !== undefined || changes.coverImage !== undefined)) {
      const { saveImages } = await import("../media.js");
      return saveImages(value, changes, commit);
    }
    return commit();
  },
  async persist(key, value, version) {
    try {
      await put(key, JSON.stringify(value), {
        access: "private", addRandomSuffix: false, contentType: "application/json",
        ...(version ? { ifMatch: version } : { allowOverwrite: false }),
      });
      return true;
    } catch (error) {
      if (error instanceof BlobPreconditionFailedError || (!version && /already exists/i.test(error.message))) return false;
      throw error;
    }
  },
};

export default libraryHandler(store, "https://streamsphere-watch.vercel.app");
