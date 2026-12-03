import assert from "node:assert/strict";
import { test, mock } from "node:test";
import type { SuiClientTypes } from "@mysten/sui/client";
import { hashFile } from "../src/lib/hash";
import { normalizeHash, validateMetadata } from "../src/lib/validation";
import {
  uploadToWalrus,
  getWalrusFileUrl,
  downloadWalrusFile,
} from "../src/lib/walrus";
import {
  requireSuccessfulTransaction,
  TransactionPendingError,
} from "../src/lib/transactions";

const blobId = "x".repeat(43);

test("SHA-256 uses original file bytes", async () => {
  assert.equal(
    await hashFile(new File(["abc"], "sample.txt")),
    "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
  );
});
test("rejects large files before hashing or uploading", async () => {
  const file = new File([new Uint8Array(10 * 1024 * 1024 + 1)], "large");
  await assert.rejects(hashFile(file), /10 MB/);
  await assert.rejects(uploadToWalrus(file), /10 MB/);
});
test("metadata limits count UTF-8 bytes", () => {
  assert.throws(
    () =>
      validateMetadata({
        name: "文".repeat(100),
        description: "",
        location: "",
        category: "document",
      }),
    /256 byte/,
  );
  assert.throws(
    () =>
      validateMetadata({
        name: "  ",
        description: "",
        location: "",
        category: "document",
      }),
    /required/,
  );
  assert.throws(() => normalizeHash("xyz"), /SHA-256/);
});
test("Walrus handles both certified response formats and requests explicit retention", async () => {
  for (const response of [
    { newlyCreated: { blobObject: { blobId } } },
    { alreadyCertified: { blobId } },
  ]) {
    const mocked = mock.method(
      globalThis,
      "fetch",
      async (url: string, init: RequestInit) => {
        assert.match(url, /epochs=5&permanent=true/);
        assert.equal(init.method, "PUT");
        return Response.json(response);
      },
    );
    try {
      assert.equal(
        await uploadToWalrus(new File(["abc"], "sample.txt")),
        blobId,
      );
    } finally {
      mocked.mock.restore();
    }
  }
});
test("Walrus rejects HTTP failures and malformed blob IDs", async () => {
  for (const response of [
    new Response("Unavailable", { status: 503 }),
    Response.json({ alreadyCertified: { blobId: 123 } }),
  ]) {
    const mocked = mock.method(globalThis, "fetch", async () => response);
    try {
      await assert.rejects(
        uploadToWalrus(new File(["abc"], "sample.txt")),
        /Walrus|Invalid/,
      );
    } finally {
      mocked.mock.restore();
    }
  }
});
test("Walrus download refuses HTTP errors", async () => {
  const mocked = mock.method(
    globalThis,
    "fetch",
    async () => new Response("Missing", { status: 404 }),
  );
  try {
    await assert.rejects(getWalrusFileUrl(blobId), /404/);
  } finally {
    mocked.mock.restore();
  }
});
test("transaction success requires successful effects", () => {
  const response = (success: boolean) =>
    ({
      $kind: success ? "Transaction" : "FailedTransaction",
      [success ? "Transaction" : "FailedTransaction"]: {
        digest: "digest",
        status: { success, error: success ? null : { message: "MoveAbort" } },
      },
    }) as unknown as SuiClientTypes.TransactionResult;
  assert.doesNotThrow(() => requireSuccessfulTransaction(response(true)));
  assert.throws(
    () => requireSuccessfulTransaction(response(false)),
    /MoveAbort/,
  );
  assert.equal(new TransactionPendingError("submitted").digest, "submitted");
});

test("Walrus download bounds streamed bytes even without a Content-Length header", async () => {
  let cancelled = false;
  const stream = new ReadableStream({
    start(controller) {
      controller.enqueue(new Uint8Array(10 * 1024 * 1024 + 1));
    },
    cancel() {
      cancelled = true;
    },
  });
  const mocked = mock.method(
    globalThis,
    "fetch",
    async () => new Response(stream),
  );
  try {
    await assert.rejects(downloadWalrusFile(blobId), /10 MB/);
    assert.equal(cancelled, true);
  } finally {
    mocked.mock.restore();
  }
});
