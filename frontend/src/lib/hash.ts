import { validateFile } from "./validation";

export async function hashFile(file: File): Promise<string> {
  validateFile(file);
  if (!globalThis.crypto?.subtle)
    throw new Error("File hashing requires HTTPS or localhost.");
  const buffer = await file.arrayBuffer();
  const hashBuffer = await crypto.subtle.digest("SHA-256", buffer);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, "0")).join("");
}
