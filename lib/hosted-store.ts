import { BlobPreconditionFailedError, get, put } from "@vercel/blob";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

// Each function invocation works on its own copy of the small SQLite file.
export async function withHostedDatabase<T>(
  work: (path: string) => T,
  readOnly: boolean,
): Promise<T> {
  const key =
    process.env.VERCEL_ENV === "production"
      ? "production/queue.sqlite"
      : "preview/queue.sqlite";

  for (let attempt = 0; attempt < 3; attempt++) {
    const directory = await mkdtemp(join(tmpdir(), "quickops-"));
    const path = join(directory, "queue.sqlite");
    try {
      const current = await get(key, { access: "private", useCache: false });
      if (current) {
        if (current.statusCode !== 200) throw new Error("Missing queue data");
        await writeFile(
          path,
          new Uint8Array(await new Response(current.stream).arrayBuffer()),
        );
      }

      const result = work(path);
      if (current && readOnly) return result;

      // Only replace the exact version we read. Retry from scratch on conflict.
      await put(key, await readFile(path), {
        access: "private",
        addRandomSuffix: false,
        allowOverwrite: Boolean(current),
        ifMatch: current?.blob.etag,
        contentType: "application/octet-stream",
      });
      return result;
    } catch (error) {
      if (!(error instanceof BlobPreconditionFailedError)) throw error;
    } finally {
      await rm(directory, { recursive: true });
    }
  }
  throw new Error("Queue changed during all three save attempts");
}
