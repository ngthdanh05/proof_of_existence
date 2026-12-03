import { useCurrentClient } from "@mysten/dapp-kit-react";
import { useState, useCallback, useRef } from "react";
import {
  verifyProofByHash,
  verifyProofById,
  type VerifyResult,
} from "@/lib/proofs";
export type { VerifyResult } from "@/lib/proofs";

export function useVerifyProof() {
  const client = useCurrentClient();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const request = useRef(0);
  const verify = useCallback(
    async (value: string, byId: boolean): Promise<VerifyResult> => {
      const current = ++request.current;
      setLoading(true);
      setError(null);
      try {
        return await (byId
          ? verifyProofById(client, value)
          : verifyProofByHash(client, value));
      } catch (err) {
        if (current === request.current)
          setError(
            err instanceof Error
              ? err.message
              : "Verification failed. Please retry.",
          );
        throw err;
      } finally {
        if (current === request.current) setLoading(false);
      }
    },
    [client],
  );
  const verifyByHash = useCallback(
    (hash: string) => verify(hash, false),
    [verify],
  );
  const verifyByObjectId = useCallback(
    (id: string) => verify(id, true),
    [verify],
  );
  return { verifyByHash, verifyByObjectId, loading, error };
}
