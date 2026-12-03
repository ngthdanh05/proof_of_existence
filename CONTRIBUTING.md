# Contributing to SuiProof

Thank you for helping improve SuiProof. Contributions can include bug reports, documentation, frontend improvements, contract fixes, and tests.

## Before you start

Read the [README](README.md) and the documentation relevant to your change:

- [Frontend setup](frontend/README.md)
- [Contract API](contracts/proof_of_existence/README.md)
- [Review and known limitations](docs/REVIEW.md)
- [Deployment behavior](docs/DEPLOYMENT.md)

For a substantial feature or a change to the proof/ownership model, open an issue first to discuss the intended behavior. Small fixes and documentation corrections can go directly to a pull request.

## Local setup

You need Node.js 22+ and npm. Contract work also requires a Sui CLI compatible with testnet, currently 1.85.2 or a compatible newer release.

```bash
git clone https://github.com/ngthdanh05/proof_of_existence.git
cd proof_of_existence
# If contributing from a fork, clone your fork instead.
git switch -c fix/short-description
cd frontend
npm ci
cp .env.example .env.local
npm run dev
```

The application includes public testnet defaults. Only override the environment values needed for your work. Use testnet and harmless sample files when exercising public storage.

## Development guidelines

### Frontend

- Keep the create/verify routes using the shared form components rather than introducing duplicate flows.
- Distinguish network/configuration failures from a genuinely absent or revoked proof.
- Preserve guards against stale file hashes, duplicate submissions, and uncertain transaction confirmation.
- Read timestamps and registrants from chain data. Do not generate certificate timestamps from the browser clock.
- Handle loading, error, disconnected-wallet, and mobile states; use accessible labels and controls.
- Avoid unnecessary dependencies. Commit `frontend/package-lock.json` when dependencies change and verify installation with `npm ci`.

### Smart contracts and chain integration

- Keep Move structs, events, frontend BCS schemas, and transaction arguments aligned. Field order in `frontend/src/lib/bcs.ts` must match the Move serialization layout exactly.
- Preserve existing public signatures, object layouts/abilities, and abort-code meanings when proposing a compatible upgrade.
- Include regression tests for changes to validation, authorization, duplicate registration, or registry accounting.
- Verify the exact package/type and registry membership when reading proof data.
- Account for historical package versions remaining callable. A frontend configuration change alone does not disable old code on a shared object.
- Document changes to registrant/holder semantics, revocation, or registration uniqueness explicitly.

### Configuration and sensitive data

- Never commit private keys, seed phrases, keystores, credentials, local `.env` files, or deployment claim URLs.
- Every `NEXT_PUBLIC_*` value is public. Use `.env.example` only for non-sensitive configuration.
- Keep `Move.lock`, `Published.toml`, and `frontend/package-lock.json` tracked. Publication metadata changes belong to a documented, actual deployment.
- Do not include build output, browser profiles, generated test reports, or local hosting state in a pull request.

## Checks before opening a pull request

Run the checks relevant to your changes and report their results. For frontend code changes, from `frontend/`:

```bash
npm run lint
npm run typecheck
npm test
npm run build
```

For changes affecting user flows, wallet integration, QR behavior, or contract access, also run:

```bash
npx playwright install --with-deps chromium firefox webkit
npm run test:e2e -- --workers=2
```

Browser tests start an isolated production server on port 3100 and use a test wallet plus mocked service responses. They do not spend SUI or upload real files.

For contract changes, from `contracts/proof_of_existence/`:

```bash
sui move build
sui move test
```

Run `npm audit` for dependency changes. Documentation-only changes generally need link/path and command review rather than a full application test run.

### Live checks and deployment

`npm run check:deployment` performs read-only testnet/deployment queries. `npm run smoke:live` uploads a public sample, uses the active CLI signer, and spends test SUI on create/revoke transactions. Run the latter deliberately and follow [the deployment guide](docs/DEPLOYMENT.md).

Submitting a pull request does not require publishing or upgrading a contract. Keep deployment actions separate from ordinary code checks. Coordinate changes to production/testnet addresses and publication metadata with the deployment owner, and record any executed transactions.

## Pull requests

Keep each pull request focused on one problem. Include:

- The problem and the resulting behavior.
- Relevant issue links, if any.
- Checks run and their results; explain anything you could not verify.
- Screenshots for visible UI changes, including mobile when relevant.
- Contract compatibility, environment, deployment, or migration implications.

Use descriptive branch names such as `fix/verify-network-errors` or `docs/setup-guide`. Write commit messages that describe the change, such as `fix: distinguish RPC errors from missing proofs`. No specific commit-message convention is required.

Update documentation when behavior or setup changes. Do not mark live-wallet, hosted, or physical-device checks as complete based only on mocks.

## Reporting bugs

Include reproduction steps, expected/actual behavior, the affected route, browser/OS, selected Sui network, and package/registry IDs where relevant. A public transaction digest can help diagnose chain behavior.

Remove credentials and personal file contents from screenshots and logs. Do not attach private documents to public issues.

## Reporting security issues

Do not post exploit instructions or secrets in a public issue. Use GitHub private vulnerability reporting if it is enabled for the repository. Otherwise, open a non-sensitive issue requesting a private contact channel.
