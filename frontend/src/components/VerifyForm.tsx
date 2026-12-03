"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { hashFile } from "@/lib/hash";
import { normalizeHash } from "@/lib/validation";
import { NETWORK, explorerUrl } from "@/lib/constants";
import { downloadWalrusFile, getWalrusViewUrl } from "@/lib/walrus";
import { useVerifyProof, type VerifyResult } from "@/hooks/useVerifyProof";
import { ProofData } from "@/types/proof";
import { RevokeProof } from "./RevokeProof";

export function VerifyForm({
  initialHash,
  initialId,
  initialNetwork,
}: {
  initialHash?: string | null;
  initialId?: string | null;
  initialNetwork?: string | null;
}) {
  const { verifyByHash, verifyByObjectId } = useVerifyProof();
  const [query, setQuery] = useState("");
  const [result, setResult] = useState<VerifyResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const request = useRef(0);

  const verify = useCallback(
    async (value: string, expectedHash?: string | null) => {
      const current = ++request.current;
      setResult(null);
      setError(null);
      setBusy(true);
      try {
        const input = value.trim();
        if (!input) throw new Error("Enter a SHA-256 hash or Proof Object ID.");
        const response = await (/^0x/i.test(input)
          ? verifyByObjectId(input)
          : verifyByHash(input));
        if (expectedHash) {
          const hash = normalizeHash(expectedHash);
          if (response.exists && response.proofData.fileHash !== hash)
            throw new Error(
              "The QR link's hash does not match this proof. Verification failed.",
            );
        }
        if (current === request.current) setResult(response);
      } catch (err) {
        if (current === request.current)
          setError(
            err instanceof Error
              ? err.message
              : "Verification failed. Please retry.",
          );
      } finally {
        if (current === request.current) setBusy(false);
      }
    },
    [verifyByHash, verifyByObjectId],
  );

  useEffect(() => {
    const counter = request;
    if (initialNetwork && initialNetwork !== NETWORK) {
      ++request.current;
      setBusy(false);
      setResult(null);
      setError(
        `This QR link is for ${initialNetwork}; this application is configured for ${NETWORK}.`,
      );
      return;
    }
    const value = initialId || initialHash;
    setQuery(value || "");
    if (value) void verify(value, initialId ? initialHash : null);
    else {
      ++request.current;
      setResult(null);
      setError(null);
      setBusy(false);
    }
    return () => {
      ++counter.current;
    };
  }, [initialHash, initialId, initialNetwork, verify]);

  async function selectFile(file?: File) {
    const current = ++request.current;
    setResult(null);
    setError(null);
    setQuery("");
    if (!file) {
      setBusy(false);
      return;
    }
    setBusy(true);
    try {
      const hash = await hashFile(file);
      if (current !== request.current) return;
      setQuery(hash);
      await verify(hash);
    } catch (err) {
      if (current === request.current) {
        setError(err instanceof Error ? err.message : "File hashing failed.");
        setBusy(false);
      }
    }
  }

  return (
    <div className="space-y-6">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void verify(query);
        }}
        className="rounded-xl border p-6 space-y-4 bg-white dark:bg-slate-900"
      >
        <label className="block text-sm font-medium">
          SHA-256 hash or Proof Object ID
          <input
            value={query}
            onChange={(e) => {
              ++request.current;
              setQuery(e.target.value);
              setResult(null);
              setError(null);
              setBusy(false);
            }}
            placeholder="64-character hash or 0x… object ID"
            className="mt-2 w-full p-3 border rounded-lg text-sm font-mono dark:bg-slate-800"
          />
        </label>
        <button
          disabled={busy || !query.trim()}
          type="submit"
          className="rounded-lg bg-blue-600 px-4 py-2 text-white disabled:opacity-50"
        >
          {busy ? "Verifying…" : "Verify proof"}
        </button>
        <label
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            void selectFile(e.dataTransfer.files[0]);
          }}
          className="block p-4 border-2 border-dashed rounded-lg text-sm cursor-pointer"
        >
          Select or drop a file to verify (maximum 10 MB)
          <input
            aria-label="File to verify"
            type="file"
            onChange={(e) => void selectFile(e.target.files?.[0])}
            className="block mt-2 w-full"
          />
        </label>
        <p className="text-xs text-slate-500">
          Verification hashes your file locally. No file upload or wallet
          connection is needed.
        </p>
      </form>
      {busy && (
        <p role="status" className="text-sm">
          Checking the proof in the Sui {NETWORK} registry…
        </p>
      )}
      {error && (
        <p
          role="alert"
          className="p-4 border border-red-300 rounded-lg text-red-600 break-all"
        >
          {error}
        </p>
      )}
      {!busy &&
        result &&
        (result.exists ? (
          <ProofDetails
            key={result.proofData.id}
            proof={result.proofData}
            onRevoked={() => setResult({ exists: false })}
          />
        ) : (
          <p role="status" className="p-5 border rounded-lg">
            No active proof found in this registry. It may have been revoked or
            never registered.
          </p>
        ))}
    </div>
  );
}

function ProofDetails({
  proof,
  onRevoked,
}: {
  proof: ProofData;
  onRevoked: () => void;
}) {
  const [integrity, setIntegrity] = useState("");
  const [checking, setChecking] = useState(false);
  async function checkBlob() {
    setChecking(true);
    setIntegrity("");
    try {
      const hash = await hashFile(await downloadWalrusFile(proof.blobId));
      setIntegrity(
        hash === proof.fileHash
          ? "Stored file matches the registered SHA-256 hash."
          : "Integrity check failed: the stored file does not match the registered hash.",
      );
    } catch (err) {
      setIntegrity(
        err instanceof Error ? err.message : "Could not check stored file.",
      );
    } finally {
      setChecking(false);
    }
  }
  const details = [
    ["Document name", proof.metadata?.name],
    ["Category", proof.metadata?.category],
    ["Description", proof.metadata?.description],
    ["Location", proof.metadata?.location],
    ["Proof Object ID", proof.id],
    ["SHA-256 hash", proof.fileHash],
    ["Registrant address", proof.owner],
    ["Registered at", new Date(proof.timestamp).toLocaleString()],
  ];
  return (
    <section
      aria-label="Verified proof"
      className="rounded-xl border border-emerald-400 p-6 bg-white dark:bg-slate-900 space-y-4"
    >
      <h2 className="text-xl font-bold text-emerald-700">
        Active proof verified on Sui {NETWORK}
      </h2>
      <dl className="space-y-3 text-sm">
        {details
          .filter(([, value]) => value)
          .map(([label, value]) => (
            <div key={label}>
              <dt className="font-semibold">{label}</dt>
              <dd className="break-all font-mono text-xs mt-1">{value}</dd>
            </div>
          ))}
      </dl>
      {proof.holder && proof.holder !== proof.owner && (
        <p className="text-sm">
          Current object holder:{" "}
          <span className="break-all font-mono">{proof.holder}</span>. The
          registrant address records the original creator.
        </p>
      )}
      <div className="flex flex-wrap gap-4 text-sm">
        <a
          href={explorerUrl("object", proof.id)}
          target="_blank"
          rel="noreferrer"
          className="underline"
        >
          View on Sui explorer
        </a>
        <a
          href={getWalrusViewUrl(proof.blobId)}
          target="_blank"
          rel="noreferrer"
          className="underline"
        >
          View public original on Walrus
        </a>
        <button
          type="button"
          disabled={checking}
          onClick={checkBlob}
          className="underline disabled:opacity-50"
        >
          {checking ? "Checking stored file…" : "Check stored file integrity"}
        </button>
      </div>
      {integrity && (
        <p role="status" className="text-sm">
          {integrity}
        </p>
      )}
      <p className="text-xs text-slate-500">
        This verifies an active hash registration and its timestamp. It does not
        establish authorship or legal ownership. Original file availability is
        checked separately.
      </p>
      <RevokeProof proof={proof} onRevoked={onRevoked} />
    </section>
  );
}
