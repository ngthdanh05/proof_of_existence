import { MAX_FILE_SIZE, validateFile } from "./validation";
import {
  WALRUS_PUBLISHER_URL,
  WALRUS_AGGREGATOR_URL,
  WALRUS_EPOCHS,
} from "./constants";

export async function uploadToWalrus(file: File): Promise<string> {
  validateFile(file);

  try {
    const response = await fetch(
      `${WALRUS_PUBLISHER_URL.replace(/\/$/, "")}/v1/blobs?epochs=${WALRUS_EPOCHS}&permanent=true`,
      {
        method: "PUT",
        signal: AbortSignal.timeout(120_000),
        body: file,
        headers: {
          "Content-Type": "application/octet-stream",
        },
      },
    );

    if (!response.ok) {
      throw new Error(
        `Walrus upload failed with status ${response.status}: ${response.statusText}`,
      );
    }

    const result = await response.json();

    // Xử lý cả 2 trường hợp: File mới upload (newlyCreated) hoặc File đã tồn tại trên mạng (alreadyCertified)
    const blobId =
      result.newlyCreated?.blobObject?.blobId ??
      result.alreadyCertified?.blobId;

    if (typeof blobId !== "string" || !/^[A-Za-z0-9_-]{43}$/.test(blobId)) {
      throw new Error("Invalid response format from Walrus Publisher");
    }

    return blobId;
  } catch (error) {
    if (error instanceof Error) {
      throw error;
    }
    throw new Error("Network error occurred while uploading to Walrus");
  }
}

export function getWalrusViewUrl(blobId: string): string {
  return `${WALRUS_AGGREGATOR_URL.replace(/\/$/, "")}/v1/blobs/${encodeURIComponent(blobId)}`;
}
export async function downloadWalrusFile(blobId: string): Promise<File> {
  const response = await fetch(getWalrusViewUrl(blobId), {
    signal: AbortSignal.timeout(30_000),
  });
  if (!response.ok)
    throw new Error(
      `Walrus download failed (${response.status}). Storage may have expired; try again later.`,
    );
  if (Number(response.headers.get("content-length")) > MAX_FILE_SIZE)
    throw new Error("Stored file exceeds the 10 MB limit.");
  const reader = response.body?.getReader();
  if (!reader) throw new Error("Walrus returned no file content.");
  const chunks: Uint8Array<ArrayBuffer>[] = [];
  let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_FILE_SIZE) {
        await reader.cancel();
        throw new Error("Stored file exceeds the 10 MB limit.");
      }
      chunks.push(new Uint8Array(value));
    }
  } finally {
    reader.releaseLock();
  }
  return new File(chunks, "original", { type: "application/octet-stream" });
}

/** The caller must revoke the returned URL when it is no longer needed. */
export async function getWalrusFileUrl(blobId: string): Promise<string> {
  return URL.createObjectURL(await downloadWalrusFile(blobId));
}
