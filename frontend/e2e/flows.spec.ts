import { test, expect, type Page } from "@playwright/test";
import { createHash } from "node:crypto";
import { bcs } from "@mysten/sui/bcs";
import { GrpcTypes } from "@mysten/sui/grpc";
import { deriveDynamicFieldID, toBase64 } from "@mysten/sui/utils";
import { Transaction } from "@mysten/sui/transactions";
import { ProofObjectBcs, RegistryBcs, ProofCreatedBcs } from "../src/lib/bcs";

const packageId =
  "0x56a51cb422b069f443ff2e5157584f3235e3ad6f2018b051183c0d2c7c542a9e";
const registryId =
  "0x68e1db437480f79f88f1883750fef0eca4983c9bf736af84ec57b3e4e08f4dfc";
const proofId = `0x${"1".repeat(64)}`;
const tableId = `0x${"2".repeat(64)}`;
const owner = `0x${"3".repeat(64)}`;
const blobId = "x".repeat(43);
const fileContent = "Proof of existence integration sample";
const hash = createHash("sha256").update(fileContent).digest("hex");
const timestamp = 1700000000000;
const fieldId = deriveDynamicFieldID(
  tableId,
  "0x1::string::String",
  bcs.string().serialize(hash).toBytes(),
);
const file = {
  name: "sample.txt",
  mimeType: "text/plain",
  buffer: Buffer.from(fileContent),
};
const fields = {
  id: proofId,
  hash,
  blob_id: blobId,
  owner,
  created_at: timestamp,
  metadata: {
    name: "sample.txt",
    description: "",
    location: "",
    category: "document",
  },
};

function frame(bytes: Uint8Array) {
  const header = Buffer.alloc(5);
  header.writeUInt32BE(bytes.length, 1);
  const trailers = Buffer.from("grpc-status: 0\r\n");
  const trailerHeader = Buffer.alloc(5);
  trailerHeader[0] = 128;
  trailerHeader.writeUInt32BE(trailers.length, 1);
  return Buffer.concat([header, bytes, trailerHeader, trailers]);
}

async function setup(
  page: Page,
  options: {
    exists?: boolean;
    offline?: boolean;
    wrongType?: boolean;
    failTransaction?: boolean;
    uploadFails?: boolean;
    rejectSignature?: boolean;
    executionOffline?: boolean;
  } = {},
) {
  let exists = options.exists ?? true;
  let uploads = 0;
  let executions = 0;
  const signed = bcs.TransactionData.serialize({
    V1: {
      kind: { ProgrammableTransaction: { inputs: [], commands: [] } },
      sender: owner,
      gasData: { payment: [], owner, price: 1, budget: 1000000 },
      expiration: { None: true },
    },
  }).toBytes();
  const signedBase64 = toBase64(signed);
  const digest = await Transaction.from(signedBase64).getDigest();
  await page.addInitScript(
    ({ owner, bytes, reject }) => {
      const account = {
        address: owner,
        publicKey: new Uint8Array(32),
        chains: ["sui:testnet"],
        features: ["sui:signTransaction"],
      };
      const wallet = {
        version: "1.0.0",
        name: "SuiProof Test Wallet",
        icon: "data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg'/>",
        chains: ["sui:testnet"],
        accounts: [account],
        features: {
          "standard:connect": {
            version: "1.0.0",
            connect: async () => ({ accounts: [account] }),
          },
          "standard:disconnect": {
            version: "1.0.0",
            disconnect: async () => {},
          },
          "standard:events": { version: "1.0.0", on: () => () => {} },
          "sui:signTransaction": {
            version: "2.0.0",
            signTransaction: async ({
              transaction,
              chain,
            }: {
              transaction: { toJSON: () => Promise<string> };
              chain: string;
            }) => {
              if (reject) throw new Error("User rejected signature");
              const json = await transaction.toJSON();
              (
                window as unknown as { signedTransaction: unknown }
              ).signedTransaction = { json, chain };
              return { bytes, signature: "AA==" };
            },
          },
        },
      };
      const register = (api: { register: (wallet: unknown) => void }) =>
        api.register(wallet);
      window.addEventListener("wallet-standard:app-ready", (event) =>
        register((event as CustomEvent).detail),
      );
      window.dispatchEvent(
        new CustomEvent("wallet-standard:register-wallet", {
          detail: register,
        }),
      );
    },
    { owner, bytes: signedBase64, reject: options.rejectSignature ?? false },
  );

  await page.route(
    "https://publisher.walrus-testnet.walrus.space/**",
    async (route) => {
      uploads++;
      if (options.uploadFails)
        return route.fulfill({ status: 503, body: "Unavailable" });
      await route.fulfill({
        json: { newlyCreated: { blobObject: { blobId } } },
      });
    },
  );
  await page.route(
    "https://aggregator.walrus-testnet.walrus.space/**",
    (route) => route.fulfill({ body: fileContent }),
  );
  await page.route("https://fullnode.testnet.sui.io/**", async (route) => {
    if (options.offline) return route.abort();
    const path = new URL(route.request().url()).pathname;
    const request = route.request().postDataBuffer()!;
    let response: Uint8Array;
    if (path.endsWith("/BatchGetObjects")) {
      const decoded = GrpcTypes.BatchGetObjectsRequest.fromBinary(
        request.subarray(5),
      );
      const objects = decoded.requests.map(({ objectId }) => {
        let content: Uint8Array;
        let type: string;
        if (objectId === registryId) {
          content = RegistryBcs.serialize({
            id: registryId,
            proofs: { id: tableId, size: exists ? 1 : 0 },
            total_proofs: exists ? 1 : 0,
          }).toBytes();
          type = `${packageId}::registry::ProofRegistry`;
        } else if (objectId === fieldId && exists) {
          content = bcs
            .struct("Field", {
              id: bcs.Address,
              name: bcs.string(),
              value: bcs.Address,
            })
            .serialize({ id: fieldId, name: hash, value: proofId })
            .toBytes();
          type =
            "0x2::dynamic_field::Field<0x1::string::String,0x2::object::ID>";
        } else if (objectId === proofId && exists) {
          content = ProofObjectBcs.serialize(fields).toBytes();
          type = options.wrongType
            ? "0x2::coin::Coin<0x2::sui::SUI>"
            : `${packageId}::core::ProofObject`;
        } else
          return GrpcTypes.GetObjectResult.create({
            result: {
              oneofKind: "error",
              error: { code: 5, message: "Not found", details: [] },
            },
          });
        return GrpcTypes.GetObjectResult.create({
          result: {
            oneofKind: "object",
            object: {
              objectId,
              version: BigInt(1),
              digest,
              objectType: type,
              owner: { kind: 1, address: owner },
              contents: { value: content },
            },
          },
        });
      });
      response = GrpcTypes.BatchGetObjectsResponse.toBinary(
        GrpcTypes.BatchGetObjectsResponse.create({ objects }),
      );
    } else if (
      path.endsWith("/ExecuteTransaction") ||
      path.endsWith("/GetTransaction")
    ) {
      if (path.endsWith("/ExecuteTransaction")) {
        executions++;
        if (options.executionOffline) return route.abort();
        if (!options.failTransaction) exists = !exists;
      }
      const transaction = GrpcTypes.ExecutedTransaction.create({
        digest,
        transaction: { sender: owner },
        effects: {
          status: {
            success: !options.failTransaction,
            ...(options.failTransaction
              ? { error: { description: "MoveAbort", kind: 1 } }
              : {}),
          },
          epoch: BigInt(1),
          transactionDigest: digest,
        },
        events: {
          events: [
            {
              eventType: `${packageId}::core::ProofCreated`,
              packageId,
              module: "core",
              sender: owner,
              contents: {
                value: ProofCreatedBcs.serialize({
                  proof_id: proofId,
                  hash,
                  owner,
                  blob_id: blobId,
                  created_at: timestamp,
                }).toBytes(),
              },
            },
          ],
        },
      });
      response = path.endsWith("/ExecuteTransaction")
        ? GrpcTypes.ExecuteTransactionResponse.toBinary({ transaction })
        : GrpcTypes.GetTransactionResponse.toBinary({ transaction });
    } else throw new Error(`Unexpected gRPC method: ${path}`);
    await route.fulfill({
      body: frame(response),
      headers: {
        "content-type": "application/grpc-web+proto",
        "grpc-status": "0",
        "access-control-expose-headers": "grpc-status,grpc-message",
      },
    });
  });
  return { uploads: () => uploads, executions: () => executions };
}

async function connect(page: Page) {
  await page
    .getByRole("button", { name: "Connect wallet", exact: true })
    .click();
  await page.getByRole("button", { name: "SuiProof Test Wallet" }).click();
  await expect(page.getByRole("button", { name: /Disconnect/ })).toBeVisible();
}

test("verify by hash, file and QR; inspect metadata and blob integrity", async ({
  page,
}) => {
  await setup(page);
  await page.goto(`/verify?hash=${hash}&proof=${proofId}&network=testnet`);
  await expect(
    page.getByRole("heading", { name: "Active proof verified on Sui testnet" }),
  ).toBeVisible();
  await expect(page.getByText("sample.txt", { exact: true })).toBeVisible();
  await page
    .getByRole("button", { name: "Check stored file integrity" })
    .click();
  await expect(
    page.getByText("Stored file matches the registered SHA-256 hash."),
  ).toBeVisible();
  await page.getByLabel("File to verify").setInputFiles(file);
  await expect(
    page.getByRole("heading", { name: "Active proof verified on Sui testnet" }),
  ).toBeVisible();
});
test("a foreign object is not authenticated", async ({ page }) => {
  await setup(page, { wrongType: true });
  await page.goto(`/verify?proof=${proofId}`);
  await expect(page.getByText(/No active proof found/)).toBeVisible();
});
test("RPC errors are distinct from absent proofs", async ({ page }) => {
  await setup(page, { offline: true });
  await page.goto(`/verify?hash=${hash}`);
  await expect(page.locator('p[role="alert"]')).toBeVisible();
  await expect(page.getByText(/No active proof found/)).not.toBeVisible();
});
test("malformed hash and QR mismatches fail explicitly", async ({ page }) => {
  await setup(page);
  await page.goto(`/verify?hash=${"00".repeat(32)}&proof=${proofId}`);
  await expect(page.locator('p[role="alert"]')).toContainText("does not match");
  await page.getByLabel("SHA-256 hash or Proof Object ID").fill("invalid");
  await page.getByRole("button", { name: "Verify proof", exact: true }).click();
  await expect(page.locator('p[role="alert"]')).toContainText("64-character");
});
test("QR network mismatch is visible", async ({ page }) => {
  await setup(page);
  await page.goto(`/verify?hash=${hash}&network=mainnet`);
  await expect(page.locator('p[role="alert"]')).toContainText(
    "configured for testnet",
  );
});
test("create, export QR, verify and revoke with wallet", async ({ page }) => {
  const state = await setup(page, { exists: false });
  await page.goto("/create");
  await connect(page);
  await page.getByLabel("File to certify").setInputFiles(file);
  await expect(page.getByText(hash, { exact: false })).toBeVisible();
  await page.getByRole("button", { name: "Create on-chain proof" }).click();
  await expect(
    page.getByRole("heading", { name: "Certificate of Existence" }),
  ).toBeVisible();
  expect(state.uploads()).toBe(1);
  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download QR (PNG)" }).click();
  expect((await downloadPromise).suggestedFilename()).toMatch(/\.png$/);
  const signed = await page.evaluate(
    () =>
      (
        window as unknown as {
          signedTransaction: { json: string; chain: string };
        }
      ).signedTransaction,
  );
  expect(signed.chain).toBe("sui:testnet");
  expect(signed.json).toContain("create_proof");
  await page.getByRole("link", { name: "Verify this proof" }).click();
  await expect(
    page.getByRole("heading", { name: "Active proof verified on Sui testnet" }),
  ).toBeVisible();
  page.on("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: "Revoke my proof" }).click();
  await expect(page.getByText(/No active proof found/)).toBeVisible();
  expect(state.executions()).toBe(2);
});
test("duplicate proof is rejected before public upload", async ({ page }) => {
  const state = await setup(page);
  await page.goto("/create");
  await connect(page);
  await page.getByLabel("File to certify").setInputFiles(file);
  await page.getByRole("button", { name: "Create on-chain proof" }).click();
  await expect(page.locator('p[role="alert"]')).toContainText(
    "already registered",
  );
  expect(state.uploads()).toBe(0);
  expect(state.executions()).toBe(0);
});
test("upload failure leaves form usable and never submits a transaction", async ({
  page,
}) => {
  const state = await setup(page, { exists: false, uploadFails: true });
  await page.goto("/create");
  await connect(page);
  await page.getByLabel("File to certify").setInputFiles(file);
  await page.getByRole("button", { name: "Create on-chain proof" }).click();
  await expect(page.locator('p[role="alert"]')).toContainText("503");
  await expect(
    page.getByRole("button", { name: "Create on-chain proof" }),
  ).toBeEnabled();
  expect(state.executions()).toBe(0);
});
test("wallet rejection retries reuse the uploaded blob", async ({ page }) => {
  const state = await setup(page, { exists: false, rejectSignature: true });
  await page.goto("/create");
  await connect(page);
  await page.getByLabel("File to certify").setInputFiles(file);
  for (let i = 0; i < 2; i++) {
    await page.getByRole("button", { name: "Create on-chain proof" }).click();
    await expect(page.locator('p[role="alert"]')).toContainText(
      "User rejected",
    );
  }
  expect(state.uploads()).toBe(1);
  expect(state.executions()).toBe(0);
});
test("mobile navigation and create form stay within viewport", async ({
  page,
}) => {
  await setup(page);
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/create");
  await expect(
    page.getByRole("heading", { name: "Create Proof of Existence" }),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
});

test("failed Move execution never produces a certificate", async ({ page }) => {
  await setup(page, { exists: false, failTransaction: true });
  await page.goto("/create");
  await connect(page);
  await page.getByLabel("File to certify").setInputFiles(file);
  await page.getByRole("button", { name: "Create on-chain proof" }).click();
  await expect(page.locator('p[role="alert"]')).toContainText(
    "Transaction failed",
  );
  await expect(
    page.getByRole("heading", { name: "Certificate of Existence" }),
  ).not.toBeVisible();
});

test("uncertain transaction submission exposes its digest and blocks retries", async ({
  page,
}) => {
  const state = await setup(page, { exists: false, executionOffline: true });
  await page.goto("/create");
  await connect(page);
  await page.getByLabel("File to certify").setInputFiles(file);
  await page.getByRole("button", { name: "Create on-chain proof" }).click();
  await expect(page.locator('p[role="alert"]')).toContainText(
    "Transaction submitted",
  );
  await expect(
    page.getByRole("link", { name: "Check submitted transaction" }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Create on-chain proof" }),
  ).toBeDisabled();
  expect(state.executions()).toBe(1);
});

test("rapidly replacing a file cannot reuse the first file's hash", async ({
  page,
}) => {
  await setup(page, { exists: false });
  await page.addInitScript(() => {
    const original = File.prototype.arrayBuffer;
    File.prototype.arrayBuffer = async function () {
      if (this.name === "slow.txt")
        await new Promise((resolve) => setTimeout(resolve, 250));
      return original.call(this);
    };
  });
  await page.goto("/create");
  await page
    .getByLabel("File to certify")
    .setInputFiles({ ...file, name: "slow.txt" });
  await page
    .getByLabel("File to certify")
    .setInputFiles({ ...file, buffer: Buffer.from("replacement") });
  const expected = createHash("sha256").update("replacement").digest("hex");
  await expect(page.getByText(expected, { exact: false })).toBeVisible();
  await expect(page.getByText(hash, { exact: false })).not.toBeVisible();
});
