import { isValidSuiObjectId } from "@mysten/sui/utils";

const configuredNetwork = process.env.NEXT_PUBLIC_SUI_NETWORK || "testnet";
if (!["testnet", "mainnet", "devnet"].includes(configuredNetwork)) {
  throw new Error(
    "NEXT_PUBLIC_SUI_NETWORK must be testnet, mainnet, or devnet.",
  );
}
export const NETWORK = configuredNetwork as "testnet" | "mainnet" | "devnet";
if (
  NETWORK !== "testnet" &&
  (!process.env.NEXT_PUBLIC_PACKAGE_ID ||
    !process.env.NEXT_PUBLIC_REGISTRY_ID ||
    !process.env.NEXT_PUBLIC_WALRUS_PUBLISHER_URL ||
    !process.env.NEXT_PUBLIC_WALRUS_AGGREGATOR_URL)
) {
  throw new Error(
    "Other networks require explicit package, registry, and Walrus endpoints.",
  );
}
export const GRPC_URL =
  process.env.NEXT_PUBLIC_SUI_GRPC_URL || process.env.NEXT_PUBLIC_SUI_RPC_URL;
export const WALRUS_EPOCHS = 5;

const DEFAULT_PACKAGE_ID =
  "0xa50c95939a1e1c546ba68d8dd8f0edb491649c1160b8d51c9c773a591a27bfc5";

export const PACKAGE_ID =
  process.env.NEXT_PUBLIC_PACKAGE_ID || DEFAULT_PACKAGE_ID;
export const REGISTRY_ID =
  process.env.NEXT_PUBLIC_REGISTRY_ID ||
  "0x3c4e5863944f0dd69bc4afffefadd82900c57998f5bf5f86daadb0aad912f8b5";

export const WALRUS_PUBLISHER_URL =
  process.env.NEXT_PUBLIC_WALRUS_PUBLISHER_URL ||
  "https://publisher.walrus-testnet.walrus.space";
export const WALRUS_AGGREGATOR_URL =
  process.env.NEXT_PUBLIC_WALRUS_AGGREGATOR_URL ||
  "https://aggregator.walrus-testnet.walrus.space";

export function explorerUrl(kind: "tx" | "object", id: string) {
  return `https://suiscan.xyz/${NETWORK}/${kind}/${encodeURIComponent(id)}`;
}

// Types retain their original package address after a Sui package upgrade.
export const PACKAGE_ORIGINAL_ID =
  process.env.NEXT_PUBLIC_PACKAGE_ORIGINAL_ID ||
  PACKAGE_ID;
export const PROOF_TYPE = `${PACKAGE_ORIGINAL_ID}::core::ProofObject`;
export const REGISTRY_TYPE = `${PACKAGE_ORIGINAL_ID}::registry::ProofRegistry`;
for (const id of [PACKAGE_ID, PACKAGE_ORIGINAL_ID, REGISTRY_ID]) {
  if (!isValidSuiObjectId(id))
    throw new Error("Package and registry IDs must be valid Sui object IDs.");
}
