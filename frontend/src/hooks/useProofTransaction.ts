import {
  useCurrentAccount,
  useDAppKit,
  useCurrentClient,
} from "@mysten/dapp-kit-react";
import { fromBase64 } from "@mysten/sui/utils";
import { Transaction } from "@mysten/sui/transactions";
import { useQueryClient } from "@tanstack/react-query";
import { NETWORK } from "@/lib/constants";
import {
  requireSuccessfulTransaction,
  TransactionPendingError,
} from "@/lib/transactions";

export function useProofTransaction() {
  const account = useCurrentAccount();
  const client = useCurrentClient();
  const kit = useDAppKit();
  const queryClient = useQueryClient();
  async function execute(tx: Transaction) {
    if (!account) throw new Error("Connect your Sui wallet first.");
    if (!account.chains.includes(`sui:${NETWORK}`))
      throw new Error(`Select ${NETWORK} in your wallet.`);
    tx.setSender(account.address);
    const signed = await kit.signTransaction({
      transaction: tx,
      account,
      network: NETWORK,
    });
    const digest = await Transaction.from(signed.bytes).getDigest();
    let result;
    try {
      result = await client.executeTransaction({
        transaction: fromBase64(signed.bytes),
        signatures: [signed.signature],
        include: { effects: true, events: true },
        signal: AbortSignal.timeout(60_000),
      });
    } catch {
      throw new TransactionPendingError(digest);
    }
    requireSuccessfulTransaction(result);
    try {
      result = await client.waitForTransaction({
        digest,
        timeout: 60_000,
        include: { effects: true, events: true },
      });
    } catch {
      throw new TransactionPendingError(digest);
    }
    const confirmed = requireSuccessfulTransaction(result);
    await queryClient.invalidateQueries({ queryKey: ["registry-stats"] });
    return confirmed;
  }
  return { execute, account };
}
