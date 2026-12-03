import assert from "node:assert/strict";
import { test } from "node:test";
import { ObjectError } from "@mysten/sui/client";
import { bcs } from "@mysten/sui/bcs";
import { ProofObjectBcs, RegistryBcs } from "../src/lib/bcs";
import {
  PACKAGE_ID,
  REGISTRY_ID,
  PROOF_TYPE,
  REGISTRY_TYPE,
} from "../src/lib/constants";
import {
  parseProof,
  readRegistry,
  verifyProofByHash,
  verifyProofById,
  type ProofClient,
  type ProofChainObject,
} from "../src/lib/proofs";

const id = `0x${"1".repeat(64)}`;
const tableId = `0x${"2".repeat(64)}`;
const owner = `0x${"3".repeat(64)}`;
const hash = "ab".repeat(32);
const proofFields = {
  id,
  hash,
  owner,
  blob_id: "x".repeat(43),
  created_at: "1700000000000",
  metadata: {
    name: "A document",
    description: "Description",
    location: "Vietnam",
    category: "document",
  },
};
function data(
  type: string,
  content: Uint8Array,
  objectId = id,
): ProofChainObject {
  return {
    objectId,
    version: "1",
    digest: "digest",
    owner: { $kind: "AddressOwner", AddressOwner: owner },
    type,
    content,
  } as ProofChainObject;
}
const proof = () =>
  data(PROOF_TYPE, ProofObjectBcs.serialize(proofFields).toBytes());
const registry = () =>
  data(
    REGISTRY_TYPE,
    RegistryBcs.serialize({
      id: REGISTRY_ID,
      proofs: { id: tableId, size: "1" },
      total_proofs: "1",
    }).toBytes(),
    REGISTRY_ID,
  );
function client({
  missing = false,
  wrongType = false,
  mismatch = false,
  fail = false,
  wrongRegistry = false,
} = {}): ProofClient {
  return {
    async getObject({ objectId: requested }: { objectId: string }) {
      if (fail) throw new Error("RPC unavailable");
      if (requested === REGISTRY_ID)
        return {
          object: wrongRegistry
            ? data(`${PACKAGE_ID}::unrelated::Registry`, new Uint8Array())
            : registry(),
        };
      return {
        object: wrongType
          ? data("0x2::coin::Coin<0x2::sui::SUI>", new Uint8Array())
          : proof(),
      };
    },
    async getDynamicField({
      parentId,
      name,
    }: {
      parentId: string;
      name: { bcs: Uint8Array };
    }) {
      assert.equal(parentId, tableId);
      assert.equal(bcs.string().parse(name.bcs), hash);
      if (missing)
        throw new ObjectError("NOT_FOUND", "Missing", { reason: "notFound" });
      return {
        dynamicField: {
          value: {
            type: "0x2::object::ID",
            bcs: bcs.Address.serialize(mismatch ? tableId : id).toBytes(),
          },
        },
      };
    },
  } as unknown as ProofClient;
}

test("hash verification normalizes input and parses metadata, registrant and chain timestamp", async () => {
  const result = await verifyProofByHash(client(), ` ${hash.toUpperCase()} `);
  assert.equal(result.exists, true);
  if (!result.exists) return;
  assert.equal(result.proofData.timestamp, 1700000000000);
  assert.equal(result.proofData.owner, owner);
  assert.equal(result.proofData.metadata?.name, "A document");
});
test("object ID requires the exact contract type", async () => {
  assert.deepEqual(await verifyProofById(client({ wrongType: true }), id), {
    exists: false,
  });
});
test("object ID must still be present in the configured registry", async () => {
  assert.deepEqual(await verifyProofById(client({ missing: true }), id), {
    exists: false,
  });
  assert.deepEqual(await verifyProofById(client({ mismatch: true }), id), {
    exists: false,
  });
});
test("absent hash returns not found", async () => {
  assert.deepEqual(await verifyProofByHash(client({ missing: true }), hash), {
    exists: false,
  });
});
test("network errors are not interpreted as absent proofs", async () => {
  await assert.rejects(
    verifyProofByHash(client({ fail: true }), hash),
    /RPC unavailable/,
  );
});
test("wrong deployment is an actionable configuration error", async () => {
  await assert.rejects(
    readRegistry(client({ wrongRegistry: true })),
    /does not match/,
  );
});
test("rejects malformed inputs before querying", async () => {
  await assert.rejects(verifyProofByHash(client(), "invalid"), /SHA-256/);
  await assert.rejects(verifyProofById(client(), "0xnot-an-id"), /Object ID/);
});
test("unrecognized RPC errors are surfaced", async () => {
  const broken = {
    ...client(),
    getDynamicField: async () => {
      throw new ObjectError("UNKNOWN", "query failed");
    },
  } as ProofClient;
  await assert.rejects(verifyProofByHash(broken, hash), /query failed/);
});
test("object fields cannot impersonate another package's proof", () => {
  const forged = proof();
  forged.type = `${tableId}::core::ProofObject`;
  assert.equal(parseProof(forged), null);
});
test("rejects malformed chain timestamps", () => {
  const malformed = proof();
  malformed.content = ProofObjectBcs.serialize({
    ...proofFields,
    created_at: "18446744073709551615",
  }).toBytes();
  assert.throws(() => parseProof(malformed), /timestamp/);
});
