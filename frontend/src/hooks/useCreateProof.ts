import { Transaction } from "@mysten/sui/transactions";
import { useRef, useState } from "react";
import { PACKAGE_ID, PACKAGE_ORIGINAL_ID, REGISTRY_ID } from "@/lib/constants";
import { isObjectType } from "@/lib/proofs";
import { normalizeHash, validateMetadata } from "@/lib/validation";
import { TransactionPendingError } from "@/lib/transactions";
import { ProofCreatedBcs } from "@/lib/bcs";
import { useProofTransaction } from "./useProofTransaction";

export interface CreateProofParams {
  contentHash: string;
  blobId: string;
  name: string;
  description: string;
  location: string;
  category: string;
}

export function useCreateProof() {
  const { execute } = useProofTransaction();
  const busy = useRef(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const createProof = async (params: CreateProofParams) => {
    if (busy.current)
      throw new Error("A proof transaction is already in progress.");
    busy.current = true;
    setLoading(true);
    setError(null);
    try {
      const hash = normalizeHash(params.contentHash);
      validateMetadata(params);
      if (!/^[A-Za-z0-9_-]{43}$/.test(params.blobId))
        throw new Error("Invalid Walrus Blob ID.");
      const tx = new Transaction();
      tx.moveCall({
        target: `${PACKAGE_ID}::core::create_proof`,
        arguments: [
          tx.object(REGISTRY_ID),
          ...[
            hash,
            params.blobId,
            params.name,
            params.description,
            params.location,
            params.category,
          ].map((value) => tx.pure.string(value)),
          tx.object("0x6"),
        ],
      });
      const result = await execute(tx);
      const event = result.events.find((event) =>
        isObjectType(
          event.eventType,
          `${PACKAGE_ORIGINAL_ID}::core::ProofCreated`,
        ),
      );
      if (!event) throw new TransactionPendingError(result.digest);
      let fields;
      try {
        fields = ProofCreatedBcs.parse(event.bcs);
      } catch {
        throw new TransactionPendingError(result.digest);
      }
      const timestamp = Number(fields.created_at);
      if (
        !Number.isSafeInteger(timestamp) ||
        timestamp <= 0 ||
        fields.hash !== hash ||
        fields.blob_id !== params.blobId
      )
        throw new TransactionPendingError(result.digest);
      return {
        txDigest: result.digest,
        proofObjectId: fields.proof_id,
        timestamp,
        ownerAddress: fields.owner,
      };
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create proof.");
      throw err;
    } finally {
      busy.current = false;
      setLoading(false);
    }
  };
  return { createProof, loading, error };
}
