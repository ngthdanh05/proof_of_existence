# SuiProof frontend

Next.js 15, React 18, Sui SDK 3 and the current `@mysten/dapp-kit-react`. Sui reads and transaction submission use gRPC-web. The deprecated JSON-RPC client is no longer used.

Requires Node.js 22+ and npm. From this directory:

```bash
npm ci
# Optional: copy .env.example to .env.local and change public deployment settings.
npm run check:deployment
npm run dev
```

Open http://localhost:3000. Connect a Sui-compatible wallet to create or revoke a proof. Verification needs no wallet. Files are limited to 10 MB. Creation uploads the original publicly to Walrus; verification computes SHA-256 locally.

`check:deployment` reads `.env`, then `.env.local`, validates the registry type and decodes its BCS data, and checks that the configured package exposes `core::create_proof`. It performs no transactions. Next.js also supports environment-specific files such as `.env.development.local`; if using those, pass the same values to the check command through the shell.

```bash
npm run lint
npm run typecheck
npm test
npm run build
npm audit
npx playwright install --with-deps chromium firefox webkit
npm run test:e2e -- --workers=2
```

Browser tests start an isolated production build/server on port 3100 with fixed test deployment settings. They exercise the actual UI and wallet-standard integration using a test wallet and protobuf gRPC responses, without spending SUI or uploading files to a real service. `test-results/` contains traces after failures. The suite runs on Chromium, Firefox and WebKit (39 cases). These tests do not replace an extension-wallet smoke test or physical mobile-device checks.

`src/lib/bcs.ts` must match Move field order exactly. `NEXT_PUBLIC_PACKAGE_ID` selects the executable package; `NEXT_PUBLIC_PACKAGE_ORIGINAL_ID` identifies the origin of types/events after an upgrade. Public gRPC endpoints and Walrus publishers can rate-limit requests; configure your own production services as needed.

See [the root README](../README.md) for deployment configuration and [the review](../docs/REVIEW.md) for findings and remaining deployment checks.


The active clean testnet deployment and real CLI-signed create/revoke evidence are recorded in [DEPLOYMENT.md](../docs/DEPLOYMENT.md). To repeat the live smoke (public upload and test-SUI transactions), use a compatible CLI:

```bash
SUI_BIN="$HOME/.local/bin/sui-testnet-1.85.2" npm run smoke:live
```

For Vercel, set project Root Directory to `frontend`; see [VERCEL.md](../docs/VERCEL.md). Local `.env` files are excluded from deployment uploads.
