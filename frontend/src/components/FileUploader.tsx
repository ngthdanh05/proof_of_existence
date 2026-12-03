"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useCurrentAccount, useCurrentClient } from "@mysten/dapp-kit-react";
import { hashFile } from "@/lib/hash";
import { validateMetadata } from "@/lib/validation";
import { verifyProofByHash } from "@/lib/proofs";
import { NETWORK, WALRUS_EPOCHS, explorerUrl } from "@/lib/constants";
import { TransactionPendingError } from "@/lib/transactions";
import { useWalrusUpload } from "@/hooks/useWalrusUpload";
import { useCreateProof } from "@/hooks/useCreateProof";
import { ProofCard } from "./ProofCard";

type Certificate = {
  txDigest: string;
  proofObjectId: string;
  contentHash: string;
  blobId: string;
  fileName: string;
  ownerAddress: string;
  timestamp: number;
};

export function FileUploader() {
  const account = useCurrentAccount();
  const latestAccount = useRef(account);
  latestAccount.current = account;
  const client = useCurrentClient();
  const { upload, reset: resetUpload } = useWalrusUpload();
  const { createProof } = useCreateProof();
  const [file, setFile] = useState<File | null>(null);
  const [hash, setHash] = useState("");
  const [preview, setPreview] = useState<string | null>(null);
  const [hashing, setHashing] = useState(false);
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const selection = useRef(0);
  const cachedBlob = useRef<{ file: File; id: string } | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [metadata, setMetadata] = useState({
    name: "",
    description: "",
    location: "",
    category: "document",
  });
  const [step, setStep] = useState(1);
  const [error, setError] = useState<string | null>(null);
  const [certificate, setCertificate] = useState<Certificate | null>(null);
  const [pending, setPending] = useState<string | null>(null);

  useEffect(() => {
    if (!file?.type.startsWith("image/")) {
      setPreview(null);
      return;
    }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  async function selectFile(selected?: File) {
    if (busyRef.current || pending) return;
    const current = ++selection.current;
    setHash("");
    setFile(null);
    setError(null);
    setStep(1);
    cachedBlob.current = null;
    if (!selected) {
      setHashing(false);
      return;
    }
    setHashing(true);
    try {
      const digest = await hashFile(selected);
      if (current !== selection.current) return;
      setFile(selected);
      setHash(digest);
      setMetadata((value) => ({ ...value, name: selected.name }));
    } catch (err) {
      if (current === selection.current)
        setError(err instanceof Error ? err.message : "File hashing failed.");
    } finally {
      if (current === selection.current) setHashing(false);
    }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busyRef.current || hashing || pending || !file || !hash) return;
    busyRef.current = true;
    setBusy(true);
    setError(null);
    try {
      if (!account) throw new Error("Connect your Sui wallet first.");
      if (!account.chains.includes(`sui:${NETWORK}`))
        throw new Error(`Select ${NETWORK} in your wallet.`);
      validateMetadata(metadata);
      const existing = await verifyProofByHash(client, hash);
      if (existing.exists)
        throw new Error(
          `This file is already registered as ${existing.proofData.id}. Open Verify to view it.`,
        );
      setStep(2);
      const blobId =
        cachedBlob.current?.file === file
          ? cachedBlob.current.id
          : await upload(file);
      cachedBlob.current = { file, id: blobId };
      if (latestAccount.current?.address !== account.address)
        throw new Error(
          "Wallet account changed. Please submit again with the current account.",
        );
      setStep(3);
      const result = await createProof({
        contentHash: hash,
        blobId,
        ...metadata,
      });
      setCertificate({
        ...result,
        blobId,
        contentHash: hash,
        fileName: metadata.name,
      });
      setStep(4);
    } catch (err) {
      if (err instanceof TransactionPendingError) setPending(err.digest);
      setError(err instanceof Error ? err.message : "Proof creation failed.");
      setStep(1);
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }

  function reset() {
    ++selection.current;
    setCertificate(null);
    setPending(null);
    setError(null);
    setFile(null);
    setHash("");
    setStep(1);
    cachedBlob.current = null;
    resetUpload();
    setMetadata({
      name: "",
      description: "",
      location: "",
      category: "document",
    });
    if (inputRef.current) inputRef.current.value = "";
  }

  return (
    <div className="space-y-5">
      <ol
        aria-label="Creation progress"
        className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs font-semibold"
      >
        {[
          "Select & hash",
          "Store on Walrus",
          "Register on Sui",
          "Certificate",
        ].map((label, index) => (
          <li
            key={label}
            aria-current={step === index + 1 ? "step" : undefined}
            className={step >= index + 1 ? "text-blue-600" : "text-slate-500"}
          >
            {index + 1}. {label}
          </li>
        ))}
      </ol>
      {certificate ? (
        <>
          <ProofCard {...certificate} />
          <button
            type="button"
            onClick={reset}
            className="rounded-lg bg-blue-600 text-white px-4 py-2"
          >
            Create another proof
          </button>
        </>
      ) : (
        <form
          onSubmit={submit}
          className="p-6 bg-white dark:bg-slate-900 border rounded-xl space-y-4 shadow-sm"
        >
          {!account && (
            <p className="text-sm text-amber-700">
              Connect your wallet to create a proof. Verification is available
              without a wallet.
            </p>
          )}
          <fieldset
            disabled={busy || !!pending}
            className="space-y-4 disabled:opacity-70"
          >
            <label
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                void selectFile(e.dataTransfer.files[0]);
              }}
              className="block border-2 border-dashed rounded-lg p-4 cursor-pointer"
            >
              <span className="block text-sm font-medium mb-2">
                Select or drop a file (maximum 10 MB)
              </span>
              <input
                ref={inputRef}
                aria-label="File to certify"
                type="file"
                onChange={(e) => void selectFile(e.target.files?.[0])}
                className="w-full text-sm"
              />
            </label>
            {preview && (
              <Image
                src={preview}
                alt="Selected file preview"
                width={320}
                height={180}
                unoptimized
                className="max-h-48 w-auto rounded-lg object-contain"
              />
            )}
            {hashing && (
              <p role="status" className="text-sm">
                Computing SHA-256…
              </p>
            )}
            {hash && (
              <p className="rounded-lg bg-slate-100 dark:bg-slate-800 p-3 text-xs break-all">
                <strong>SHA-256:</strong> {hash}
              </p>
            )}
            <label className="block text-sm">
              Document name
              <input
                required
                maxLength={256}
                value={metadata.name}
                onChange={(e) =>
                  setMetadata({ ...metadata, name: e.target.value })
                }
                className="mt-1 w-full p-2 border rounded-lg dark:bg-slate-800"
              />
            </label>
            <label className="block text-sm">
              Description
              <textarea
                maxLength={4096}
                value={metadata.description}
                onChange={(e) =>
                  setMetadata({ ...metadata, description: e.target.value })
                }
                className="mt-1 w-full p-2 border rounded-lg dark:bg-slate-800"
              />
            </label>
            <label className="block text-sm">
              Location (optional)
              <input
                maxLength={256}
                value={metadata.location}
                onChange={(e) =>
                  setMetadata({ ...metadata, location: e.target.value })
                }
                className="mt-1 w-full p-2 border rounded-lg dark:bg-slate-800"
              />
            </label>
            <label className="block text-sm">
              Category
              <select
                value={metadata.category}
                onChange={(e) =>
                  setMetadata({ ...metadata, category: e.target.value })
                }
                className="mt-1 w-full p-2 border rounded-lg dark:bg-slate-800"
              >
                {["document", "image", "product", "other"].map((value) => (
                  <option key={value}>{value}</option>
                ))}
              </select>
            </label>
            <p className="text-xs text-slate-500">
              Creating a proof uploads the original file publicly to Walrus and
              publishes its metadata on Sui {NETWORK}. Storage is requested for{" "}
              {WALRUS_EPOCHS} epochs; availability is time limited. Do not
              upload private documents.
            </p>
            <button
              type="submit"
              disabled={
                !file || !hash || hashing || !account || busy || !!pending
              }
              className="w-full py-3 bg-blue-600 text-white rounded-lg disabled:opacity-50"
            >
              {busy
                ? step === 2
                  ? "Uploading to Walrus…"
                  : step === 3
                    ? "Confirming Sui transaction…"
                    : "Checking existing proof…"
                : "Create on-chain proof"}
            </button>
          </fieldset>
        </form>
      )}
      {error && (
        <p
          role="alert"
          className="p-3 rounded-lg border border-red-300 text-sm text-red-600 break-all"
        >
          {error}
        </p>
      )}
      {pending && (
        <div className="space-y-2 text-sm">
          <a
            href={explorerUrl("tx", pending)}
            target="_blank"
            rel="noreferrer"
            className="block underline"
          >
            Check submitted transaction
          </a>
          <Link href={`/verify?hash=${hash}`} className="block underline">
            Check proof registration
          </Link>
        </div>
      )}
    </div>
  );
}
