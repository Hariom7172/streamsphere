import { unlink } from "node:fs/promises";

export async function cleanupLocalFiles(files) {
  for (const file of Object.values(files || {}).flat()) {
    if (!file?.path) continue;
    try {
      await unlink(file.path);
    } catch (error) {
      if (error.code !== "ENOENT") console.warn("Temporary upload cleanup failed");
    }
  }
}
