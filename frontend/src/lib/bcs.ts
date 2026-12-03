import { bcs } from "@mysten/sui/bcs";

export const ProofMetadataBcs = bcs.struct("ProofMetadata", {
  name: bcs.string(),
  description: bcs.string(),
  location: bcs.string(),
  category: bcs.string(),
});
export const ProofObjectBcs = bcs.struct("ProofObject", {
  id: bcs.Address,
  hash: bcs.string(),
  blob_id: bcs.string(),
  owner: bcs.Address,
  created_at: bcs.u64(),
  metadata: ProofMetadataBcs,
});
export const RegistryBcs = bcs.struct("ProofRegistry", {
  id: bcs.Address,
  proofs: bcs.struct("Table", { id: bcs.Address, size: bcs.u64() }),
  total_proofs: bcs.u64(),
});
export const ProofCreatedBcs = bcs.struct("ProofCreated", {
  proof_id: bcs.Address,
  hash: bcs.string(),
  owner: bcs.Address,
  blob_id: bcs.string(),
  created_at: bcs.u64(),
});
