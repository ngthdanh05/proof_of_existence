export const MAX_FILE_SIZE = 10 * 1024 * 1024;

export function normalizeHash(value: string): string {
  const hash = value.trim().toLowerCase();
  if (!/^[a-f0-9]{64}$/.test(hash))
    throw new Error("Enter a valid 64-character SHA-256 hash.");
  return hash;
}

export function validateFile(file: File) {
  if (file.size > MAX_FILE_SIZE)
    throw new Error("File size exceeds the 10 MB limit.");
}

export function validateMetadata(metadata: {
  name: string;
  description: string;
  location: string;
  category: string;
}) {
  const limits = { name: 256, description: 4096, location: 256, category: 64 };
  if (!metadata.name.trim()) throw new Error("Document name is required.");
  for (const key of Object.keys(limits) as (keyof typeof limits)[]) {
    if (new TextEncoder().encode(metadata[key]).length > limits[key]) {
      throw new Error(`${key} exceeds the ${limits[key]} byte limit.`);
    }
  }
}
