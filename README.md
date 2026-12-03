# SuiProof · Proof of Existence

[![Frontend checks](https://github.com/ngthdanh05/proof_of_existence/actions/workflows/frontend.yml/badge.svg)](https://github.com/ngthdanh05/proof_of_existence/actions/workflows/frontend.yml)
![Network: Sui Testnet](https://img.shields.io/badge/network-Sui_Testnet-4DA2FF)
![Next.js 15](https://img.shields.io/badge/Next.js-15-000000)
![Move 2024](https://img.shields.io/badge/Move-2024-4DA2FF)

Register a file's SHA-256 hash and timestamp on Sui, store its original bytes on Walrus, and share a verifiable certificate with a QR code.

SuiProof is a **testnet application**. A proof records a wallet's registration of a hash at a point in time; it does not establish authorship or legal ownership.

[Getting started](#getting-started) · [Configuration](#configuration) · [Development](#development) · [Deployment](#deployment) · [Contributing](CONTRIBUTING.md)

## Features

- **Create proofs:** hash a file in the browser, check for duplicates, upload to Walrus, and register metadata on Sui.
- **Verify without a wallet:** use a local file, SHA-256 hash, proof Object ID, or QR link.
- **Check storage integrity:** download the stored file and compare its SHA-256 hash with the on-chain record.
- **Share certificates:** download a QR image or use the browser print dialog to save a certificate as PDF.
- **Revoke registrations:** the recorded registrant holding the proof object can remove its active registry entry.
- **Read chain data through gRPC:** decode Move objects/events from BCS and validate their types and registry membership.

## How it works

```mermaid
flowchart LR
    A[Select file] --> B[SHA-256 in browser]
    B --> C[Check duplicate hash]
    C --> D[Upload original to Walrus]
    D --> E[Sign and register on Sui]
    E --> F[Proof object and registry entry]
    F --> G[Certificate and QR]
    H[File, hash, Object ID or QR] --> I[Verify against registry]
    I --> J[Optional Walrus integrity check]
```

The original file is stored on Walrus. Sui stores its hash, Blob ID, registrant, timestamp, and metadata. Creating a proof requires a wallet and test SUI; verifying a proof does not.

## Tech stack

| Layer | Technology |
| --- | --- |
| Smart contracts | Sui Move, 2024 edition |
| Frontend | Next.js 15, React 18, TypeScript, Tailwind CSS |
| Wallet and chain access | Sui SDK 3, `@mysten/dapp-kit-react`, gRPC-web |
| Storage | Walrus HTTP API |
| File hashing | Web Crypto API, SHA-256 |
| Testing | Move unit tests, Node.js tests via `tsx`, Playwright |

## Getting started

### Requirements

- **Node.js 22+** and npm.
- A **Sui-compatible wallet** with testnet SUI to create or revoke proofs.
- **Sui CLI 1.85.2**, or a testnet-compatible newer version, for contract development. The frontend can use the existing deployment without installing the CLI.

### Run locally

```bash
git clone https://github.com/ngthdanh05/proof_of_existence.git
cd proof_of_existence/frontend
npm ci
npm run dev
```

Open [localhost:3000](http://localhost:3000). Use **Create Proof** to register a file or **Verify** to inspect a registration.

Public testnet defaults are included in the source. To customize them, copy the configuration template before starting the app:

```bash
cp .env.example .env.local
```

File hashing requires HTTPS or localhost. Files are limited to **10 MB**.

## Configuration

Set these values in `frontend/.env.local` or your hosting provider's build environment. Restart or rebuild the frontend after changing them.

| Variable | Purpose |
| --- | --- |
| `NEXT_PUBLIC_SUI_NETWORK` | `testnet` by default; also accepts `devnet` and `mainnet` with explicit deployment and storage settings |
| `NEXT_PUBLIC_SUI_GRPC_URL` | Optional gRPC-web endpoint supporting browser CORS |
| `NEXT_PUBLIC_PACKAGE_ID` | Executable Move package address |
| `NEXT_PUBLIC_PACKAGE_ORIGINAL_ID` | Original address defining the package's types/events; differs after an upgrade |
| `NEXT_PUBLIC_REGISTRY_ID` | Shared registry belonging to the selected deployment |
| `NEXT_PUBLIC_WALRUS_PUBLISHER_URL` | Walrus upload service |
| `NEXT_PUBLIC_WALRUS_AGGREGATOR_URL` | Walrus download service |

See [`.env.example`](frontend/.env.example) for the current public values. `NEXT_PUBLIC_SUI_RPC_URL` is accepted as a legacy alias for the **gRPC** URL; JSON-RPC-only endpoints are not supported.

All `NEXT_PUBLIC_*` values are visible in the browser. Do not put private keys, seed phrases, or service credentials in them. Package, registry, and network settings must refer to the same deployment.

## Development

Run frontend commands from `frontend/`:

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the development server |
| `npm run lint` | Run ESLint with zero warnings allowed |
| `npm run typecheck` | Check TypeScript types |
| `npm test` | Run frontend unit tests |
| `npm run test:e2e -- --workers=2` | Build and test the UI on Chromium, Firefox, and WebKit |
| `npm run build` | Create a production build |
| `npm start` | Serve the production build |
| `npm run check:deployment` | Validate the configured package and registry with read-only chain queries |
| `npm run smoke:live` | Upload a public sample and execute create/revoke transactions on testnet |

Install browser dependencies before running the browser suite:

```bash
npx playwright install --with-deps chromium firefox webkit
```

For the Move package, run from the repository root:

```bash
cd contracts/proof_of_existence
sui move build
sui move test
```

Browser tests use a test wallet and mocked protobuf responses. The live smoke script uses the CLI's active signer, uploads public data, and spends test SUI. It is restricted to testnet; set `SUI_BIN` when using a versioned CLI binary. See [the deployment guide](docs/DEPLOYMENT.md) before running it.

Frontend checks run in [GitHub Actions](.github/workflows/frontend.yml). Recorded verification results and their scope are documented in [the review](docs/REVIEW.md).

## Deployment

### Sui testnet

The frontend defaults point to the clean, validated deployment recorded in [`Published.toml`](contracts/proof_of_existence/Published.toml).

| Object | Address |
| --- | --- |
| Package / original type address | `0xa50c95939a1e1c546ba68d8dd8f0edb491649c1160b8d51c9c773a591a27bfc5` |
| Shared registry | `0x3c4e5863944f0dd69bc4afffefadd82900c57998f5bf5f86daadb0aad912f8b5` |

See [deployment details](docs/DEPLOYMENT.md), [deployment records](docs/TESTNET_DEPLOYMENT.json), and [live smoke results](docs/TESTNET_SMOKE.json) for transaction evidence.

Editing Move source does not change a published package. Older package versions remain callable, so security-changing upgrades require a shared-object versioning or migration strategy.

### Vercel

Set the project **Root Directory** to `frontend`, use the **Next.js** preset, and configure the public environment values above. The repository includes `vercel.json` and excludes local environment files from deployment uploads.

Follow [the Vercel guide](docs/VERCEL.md). The recorded temporary deployment is not a permanent demo URL; it must be claimed before its expiry.

## Limitations

- **Public storage:** creation uploads the original file publicly and publishes metadata. Do not use unencrypted sensitive documents.
- **Finite retention:** uploads request five Walrus epochs with `permanent=true`. This prevents early deletion for the storage period, not indefinite retention. Automatic renewal and IPFS fallback are not implemented.
- **Registration versus integrity:** the contract records the supplied hash/Blob ID; it does not inspect the file. Use the separate integrity check to compare stored bytes.
- **Revocation:** removes the active proof and registry entry, not transaction history or Walrus data. The same hash can be registered again afterward.
- **Transfers:** transferring a proof object does not change its recorded registrant. Return it to the registrant before revoking.
- **Device testing:** automated browser tests and CLI signing do not replace testing a specific wallet extension and a real phone's QR scanner.

## Repository structure

```text
.
├── contracts/proof_of_existence/
│   ├── sources/             # Core proof logic and shared registry
│   └── tests/               # Move tests
├── frontend/
│   ├── src/app/             # Landing, create, and verify routes
│   ├── src/components/      # Wallet, forms, certificate, and QR UI
│   ├── src/hooks/           # Queries and transaction flows
│   ├── src/lib/             # BCS schemas, Sui, Walrus, hashing, validation
│   ├── scripts/             # Deployment checks and live smoke test
│   ├── tests/               # Unit tests
│   └── e2e/                 # Playwright browser tests
├── docs/                    # Design, review, deployment, and evidence
└── .github/workflows/       # CI checks
```

## Documentation

- [Frontend setup](frontend/README.md)
- [Contract API and abort codes](contracts/proof_of_existence/README.md)
- [Project plan](docs/PLAN.md)
- [Codebase review](docs/REVIEW.md)
- [Testnet deployment](docs/DEPLOYMENT.md)
- [Vercel hosting](docs/VERCEL.md)

## Contributing

Bug reports, documentation improvements, and pull requests are welcome. Read [CONTRIBUTING.md](CONTRIBUTING.md) for the development workflow, checks, and contract/frontend compatibility requirements.

## License

This repository does not currently include a `LICENSE` file.
