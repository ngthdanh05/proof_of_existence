import { bcs } from "@mysten/sui/bcs";
import { ObjectError, type SuiClientTypes } from "@mysten/sui/client";
import type { SuiGrpcClient } from "@mysten/sui/grpc";
import {
  isValidSuiObjectId,
  normalizeStructTag,
  normalizeSuiObjectId,
} from "@mysten/sui/utils";
import { PROOF_TYPE, REGISTRY_TYPE, REGISTRY_ID } from "./constants";
import { normalizeHash } from "./validation";
import { ProofObjectBcs, RegistryBcs } from "./bcs";
import type { ProofData } from "../types/proof";

export type ProofClient = Pick<SuiGrpcClient, "getObject" | "getDynamicField">;
export type ProofChainObject = SuiClientTypes.Object<{ content: true }>;
export type VerifyResult =
  | { exists: true; proofData: ProofData }
  | { exists: false; proofData?: undefined };

export function isObjectType(type: string, expected: string): boolean {
  try {
    return normalizeStructTag(type) === normalizeStructTag(expected);
  } catch {
    return false;
  }
}
function isMissing(error: unknown) {
  return (
    error instanceof ObjectError &&
    (error.reason === "notFound" || error.reason === "deleted")
  );
}
export function parseProof(data: ProofChainObject): ProofData | null {
  if (!isObjectType(data.type, PROOF_TYPE)) return null;
  const fields = ProofObjectBcs.parse(data.content);
  if (
    !/^[0-9a-f]{64}$/.test(fields.hash) ||
    !/^[A-Za-z0-9_-]{43}$/.test(fields.blob_id) ||
    fields.id !== normalizeSuiObjectId(data.objectId)
  ) {
    throw new Error("The proof contains invalid on-chain data.");
  }
  const timestamp = Number(fields.created_at);
  if (!Number.isSafeInteger(timestamp) || timestamp <= 0)
    throw new Error("Invalid on-chain timestamp.");
  return {
    id: data.objectId,
    fileHash: fields.hash,
    owner: fields.owner,
    holder:
      data.owner.$kind === "AddressOwner" ? data.owner.AddressOwner : undefined,
    blobId: fields.blob_id,
    timestamp,
    metadata: fields.metadata,
  };
}
export async function readRegistry(client: ProofClient) {
  const { object } = await client.getObject({
    objectId: REGISTRY_ID,
    include: { content: true },
    signal: AbortSignal.timeout(20_000),
  });
  if (!isObjectType(object.type, REGISTRY_TYPE))
    throw new Error(
      "Configured registry does not match the proof package on this network.",
    );
  const fields = RegistryBcs.parse(object.content);
  const total = Number(fields.total_proofs);
  if (!Number.isSafeInteger(total) || total < 0)
    throw new Error("Invalid registry count.");
  return { tableId: fields.proofs.id, total };
}
async function lookupProofId(
  client: ProofClient,
  hash: string,
): Promise<string | null> {
  const { tableId } = await readRegistry(client);
  try {
    const { dynamicField } = await client.getDynamicField({
      parentId: tableId,
      name: {
        type: "0x1::string::String",
        bcs: bcs.string().serialize(hash).toBytes(),
      },
      signal: AbortSignal.timeout(20_000),
    });
    if (!isObjectType(dynamicField.value.type, "0x2::object::ID"))
      throw new Error("Invalid registry proof reference type.");
    return normalizeSuiObjectId(bcs.Address.parse(dynamicField.value.bcs));
  } catch (error) {
    if (isMissing(error)) return null;
    throw error;
  }
}
async function readProof(client: ProofClient, id: string) {
  try {
    return parseProof(
      (
        await client.getObject({
          objectId: id,
          include: { content: true },
          signal: AbortSignal.timeout(20_000),
        })
      ).object,
    );
  } catch (error) {
    if (isMissing(error)) return null;
    throw error;
  }
}
export async function verifyProofById(
  client: ProofClient,
  value: string,
): Promise<VerifyResult> {
  const id = value.trim();
  if (!isValidSuiObjectId(id))
    throw new Error(
      "Enter a valid Sui Object ID (0x followed by 64 hexadecimal characters).",
    );
  const proofData = await readProof(client, id);
  if (!proofData) return { exists: false };
  if (
    (await lookupProofId(client, proofData.fileHash)) !==
    normalizeSuiObjectId(proofData.id)
  )
    return { exists: false };
  return { exists: true, proofData };
}
export async function verifyProofByHash(
  client: ProofClient,
  value: string,
): Promise<VerifyResult> {
  const hash = normalizeHash(value);
  const id = await lookupProofId(client, hash);
  if (!id) return { exists: false };
  const proofData = await readProof(client, id);
  if (!proofData) return { exists: false };
  if (proofData.fileHash !== hash)
    throw new Error("The registry proof does not match the requested hash.");
  return { exists: true, proofData };
}
