"use client";

import { useRef, useState } from "react";
import { Transaction } from "@mysten/sui/transactions";
import { PACKAGE_ID, REGISTRY_ID, explorerUrl } from "@/lib/constants";
import { TransactionPendingError } from "@/lib/transactions";
import { useProofTransaction } from "@/hooks/useProofTransaction";
import type { ProofData } from "@/types/proof";

export function RevokeProof({
  proof,
  onRevoked,
}: {
  proof: ProofData;
  onRevoked: () => void;
}) {
  const { execute, account } = useProofTransaction();
  const busy = useRef(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState<string | null>(null);
  if (account?.address !== proof.owner || proof.holder !== proof.owner)
    return null;

  async function revoke() {
    if (busy.current || pending) return;
    if (
      !window.confirm(
        "Revoke this proof? The registry entry and proof object will be deleted. The Walrus file remains public until its storage expires.",
      )
    )
      return;
    busy.current = true;
    setLoading(true);
    setError(null);
    try {
      const tx = new Transaction();
      tx.moveCall({
        target: `${PACKAGE_ID}::core::revoke_proof`,
        arguments: [tx.object(REGISTRY_ID), tx.object(proof.id)],
      });
      await execute(tx);
      onRevoked();
    } catch (err) {
      if (err instanceof TransactionPendingError) setPending(err.digest);
      setError(err instanceof Error ? err.message : "Revocation failed.");
    } finally {
      busy.current = false;
      setLoading(false);
    }
  }
  return (
    <div className="mt-4 space-y-2 print:hidden">
      <button
        type="button"
        onClick={revoke}
        disabled={loading || !!pending}
        className="rounded-lg bg-red-700 px-4 py-2 text-sm text-white disabled:opacity-50"
      >
        {loading ? "Confirming revocation…" : "Revoke my proof"}
      </button>
      {error && (
        <p role="alert" className="text-sm text-red-600 break-all">
          {error}
        </p>
      )}
      {pending && (
        <a
          className="text-sm underline"
          href={explorerUrl("tx", pending)}
          target="_blank"
          rel="noreferrer"
        >
          Check submitted transaction
        </a>
      )}
    </div>
  );
}
