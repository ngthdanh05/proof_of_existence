import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { randomUUID } from "node:crypto";
import { writeFile } from "node:fs/promises";
import { SimulationError } from "@mysten/sui/client";
import { Transaction } from "@mysten/sui/transactions";
import {
  NETWORK,
  PACKAGE_ID,
  PACKAGE_ORIGINAL_ID,
  REGISTRY_ID,
} from "../src/lib/constants";
import { suiClient } from "../src/lib/sui";
import { hashFile } from "../src/lib/hash";
import { uploadToWalrus, downloadWalrusFile } from "../src/lib/walrus";
import {
  verifyProofByHash,
  readRegistry,
  isObjectType,
} from "../src/lib/proofs";
import { ProofCreatedBcs } from "../src/lib/bcs";
import { requireSuccessfulTransaction } from "../src/lib/transactions";

const exec = promisify(execFile);
const cli = process.env.SUI_BIN || "sui";
const report: Record<string, unknown> = {
  checkedAt: new Date().toISOString(),
  network: NETWORK,
  packageId: PACKAGE_ID,
  originalPackageId: PACKAGE_ORIGINAL_ID,
  registryId: REGISTRY_ID,
};
async function command(args: string[]) {
  return (
    await exec(cli, ["client", ...args], {
      maxBuffer: 4 * 1024 * 1024,
      timeout: 120_000,
    })
  ).stdout.trim();
}
async function call(name: string, args: string[]) {
  const raw = await command([
    "call",
    "--package",
    PACKAGE_ID,
    "--module",
    "core",
    "--function",
    name,
    "--args",
    ...args,
    "--gas-budget",
    "50000000",
    "--json",
  ]);
  const response = JSON.parse(raw) as {
    digest?: string;
    effects?: {
      transactionDigest?: string;
      status?: { status?: string; error?: string };
    };
  };
  if (response.effects?.status?.status !== "success")
    throw new Error(`Live ${name} failed: ${raw}`);
  const digest = response.digest || response.effects?.transactionDigest;
  if (!digest) throw new Error(`Missing transaction digest after ${name}`);
  return requireSuccessfulTransaction(
    await suiClient.waitForTransaction({ digest, include: { events: true } }),
  );
}
function createTransaction(address: string, hash: string, blobId: string) {
  const tx = new Transaction();
  tx.setSender(address);
  tx.setGasBudget(50_000_000);
  tx.moveCall({
    target: `${PACKAGE_ID}::core::create_proof`,
    arguments: [
      tx.object(REGISTRY_ID),
      ...[
        hash,
        blobId,
        "Deployment smoke sample",
        "Public synthetic test data",
        "",
        "document",
      ].map((value) => tx.pure.string(value)),
      tx.object("0x6"),
    ],
  });
  return tx;
}
async function expectAbort(
  address: string,
  hash: string,
  blobId: string,
  code: string,
) {
  try {
  const result = await suiClient.simulateTransaction({
    transaction: await createTransaction(address, hash, blobId).build({
      client: suiClient,
    }),
  });
  if (
    result.$kind !== "FailedTransaction" ||
    !JSON.stringify(result.FailedTransaction.status.error).includes(
      `"abortCode":"${code}"`,
    )
  ) {
    throw new Error(`Expected Move abort ${code}: ${JSON.stringify(result)}`);
  }
  } catch (error) {
    if (error instanceof SimulationError && error.executionError?.$kind === "MoveAbort" && error.executionError.MoveAbort.abortCode === code) return;
    throw error;
  }
}
async function main() {
  if (NETWORK !== "testnet" || (await command(["active-env"])) !== "testnet")
    throw new Error(
      "Live smoke is restricted to testnet in both frontend and CLI configuration.",
    );
  const address = await command(["active-address"]);
  report.signer = address;
  const initial = await readRegistry(suiClient);
  report.initialActiveProofs = initial.total;
  const sample = process.env.SMOKE_BLOB_ID ? await downloadWalrusFile(process.env.SMOKE_BLOB_ID) : new File(
    [`Public proof-of-existence deployment smoke sample ${randomUUID()}\n`],
    "deployment-smoke.txt",
    { type: "text/plain" },
  );
  const hash = await hashFile(sample);
  report.hash = hash;
  const blobId = process.env.SMOKE_BLOB_ID || await uploadToWalrus(sample);
  report.walrusUpload = process.env.SMOKE_BLOB_ID ? "reused previously uploaded sample" : "uploaded";
  report.blobId = blobId;
  let matched = false;
  for (let attempt = 0; attempt < 4; attempt++) {
    try {
      matched = (await hashFile(await downloadWalrusFile(blobId))) === hash;
      if (matched) break;
    } catch (error) {
      if (attempt === 3) throw error;
    }
    await new Promise((resolve) => setTimeout(resolve, 1000 * 2 ** attempt));
  }
  if (!matched)
    throw new Error("Uploaded Walrus file failed integrity verification.");
  report.walrusIntegrity = "passed";
  await expectAbort(address, "invalid", blobId, "2");
  report.newHashValidation =
    "abort 2 confirmed on active package (simulation)";
  let proofId: string | undefined;
  try {
    const created = await call("create_proof", [
      REGISTRY_ID,
      ...[
        hash,
        blobId,
        "Deployment smoke sample",
        "Public synthetic test data",
        "",
        "document",
      ].map((value) => JSON.stringify(value)),
      "0x6",
    ]);
    report.createDigest = created.digest;
    const event = created.events.find((value) =>
      isObjectType(
        value.eventType,
        `${PACKAGE_ORIGINAL_ID}::core::ProofCreated`,
      ),
    );
    if (!event)
      throw new Error("Creation event missing after successful transaction.");
    proofId = ProofCreatedBcs.parse(event.bcs).proof_id;
    report.proofId = proofId;
    const verification = await verifyProofByHash(suiClient, hash);
    if (
      !verification.exists ||
      verification.proofData.id !== proofId ||
      verification.proofData.owner !== address
    )
      throw new Error("Live proof verification failed.");
    if ((await readRegistry(suiClient)).total !== initial.total + 1)
      throw new Error("Registry count did not increase after creation.");
    report.verify = "passed";
    await expectAbort(address, hash, blobId, "0");
    report.duplicateValidation = "abort 0 confirmed (simulation)";
  } finally {
    if (proofId) {
      report.revokeDigest = (
        await call("revoke_proof", [REGISTRY_ID, proofId])
      ).digest;
      if ((await verifyProofByHash(suiClient, hash)).exists)
        throw new Error("Revoked proof still verifies.");
      const final = await readRegistry(suiClient);
      if (final.total !== initial.total)
        throw new Error("Registry count did not return to its initial value.");
      report.finalActiveProofs = final.total;
      report.revoke = "passed";
    }
  }
  report.status = "passed";
}
main()
  .catch((error) => {
    report.status = "failed";
    report.error = error instanceof Error ? error.message : String(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await writeFile(
      "../docs/TESTNET_SMOKE.json",
      JSON.stringify(report, null, 2) + "\n",
    );
    console.log(JSON.stringify(report, null, 2));
  });
