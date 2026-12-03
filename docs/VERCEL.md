# Vercel deployment

The application is prepared for a production Vercel deployment backed by **Sui testnet**. The Vercel “Production” environment does not imply Sui mainnet.

## Configuration

- Repository: `ngthdanh05/proof_of_existence`
- Root Directory: `frontend`
- Framework: Next.js
- Node.js: 22.x or newer
- Install: `npm ci`
- Build: `npm run build`
- Output Directory: leave the framework default

Configure the public values from `frontend/.env.example` in the Vercel Production environment (and Preview if needed). They identify the newly published isolated testnet package/registry. Do not copy secrets or CLI keys. These same public defaults are built into the source so a clean build also works without a private `.env`.

`.vercelignore` excludes local environment files, dependencies, build output and test artifacts. `vercel.json` selects Next.js and reproducible npm installation. The GitHub repository must contain the current source changes before using a Git import; a CLI deployment can upload the local frontend directly.

## Deploy from the local workspace

For a permanent project, after authenticating your own Vercel account, from `frontend/`:

```bash
npx vercel login
npx vercel deploy --prod
```

For the first deployment, select the intended account/team and create or link a project. No Vercel account or project was preselected in this repository. A connected Vercel integration can be used instead of CLI authentication. Never paste an access token into chat.

After deployment:

1. Open `/`, `/create`, and `/verify` on the public HTTPS URL.
2. Verify the active registry count loads through gRPC with no console errors.
3. Connect a browser wallet set to testnet and create a proof from a harmless file.
4. Download the QR and scan it on another device; it should point to the deployed origin automatically.
5. Check the original file integrity, then revoke and verify that the proof is no longer active.
6. Keep the project on testnet until retention policy and any production-specific requirements are settled.

The real CLI-signed chain/storage checks are recorded in `TESTNET_SMOKE.json`. They do not replace testing a specific browser extension, a real phone camera, or the final hosted origin.

References: [Vercel root directory and build settings](https://vercel.com/docs/builds/configure-a-build), [environment variables](https://vercel.com/docs/environment-variables), and [CLI deployment](https://vercel.com/docs/cli/deploy).


## Temporary deployment without login

The current Vercel CLI also supports `npx vercel deploy --temporary --yes`. It builds locally and returns a live URL, a private claim link, and a server-set expiry. Claiming transfers the project to your account and keeps it live. See [Vercel's temporary deployment documentation](https://vercel.com/docs/deployments/deploy-without-logging-in).

A local build originally encountered a Vercel prebuilt tracing error because Next.js had traced a local `.env` that the deployment correctly excluded. The deployment is prepared from a clean source directory without local `.env` files; public production defaults come from the committed source. `next.config.ts` also excludes local env files from route traces. Generated `.vercel` output is excluded from lint and version control.

The private claim URL is never written to tracked documentation. Only the public deployment URL/status should appear in deployment evidence.


## Current public deployment

[Open the deployed application](https://instant-cygnus-se5nj4d.tmp.now). The temporary project expires at **13:10 on 2026-12-03 (Asia/Bangkok)** unless claimed. The claim link was supplied privately to the user and is excluded from the repository.

`VERCEL_DEPLOYMENT.json` records the public deployment ID/status/expiry, `VERCEL_SMOKE.json` records successful browser checks against live testnet, and `LIGHTHOUSE.json` records the hosted mobile Lighthouse measurement: Performance 97, Accessibility 100, Best Practices 100, SEO 100. These scores are one measurement of this deployed build, not a guarantee for every device or network.
