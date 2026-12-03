import type { SuiClientTypes } from "@mysten/sui/client";

export class TransactionPendingError extends Error {
  constructor(public readonly digest: string) {
    super(
      `Transaction submitted (${digest}), but confirmation could not be read. Check the transaction before trying again.`,
    );
    this.name = "TransactionPendingError";
  }
}
export function requireSuccessfulTransaction<
  T extends SuiClientTypes.TransactionInclude,
>(result: SuiClientTypes.TransactionResult<T>) {
  if (result.$kind === "FailedTransaction") {
    throw new Error(
      `Transaction failed: ${result.FailedTransaction.status.error?.message || "Unknown execution error"} (${result.FailedTransaction.digest})`,
    );
  }
  if (!result.Transaction.status.success)
    throw new TransactionPendingError(result.Transaction.digest);
  return result.Transaction;
}
