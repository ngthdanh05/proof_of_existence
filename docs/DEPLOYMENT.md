# Testnet deployment — 2026-12-03

## Active deployment

The clean deployment is the default for the frontend and local `.env`:

| Setting | Value |
| --- | --- |
| Network | Sui testnet, chain `4c78adac` |
| Package and original type address | `0xa50c95939a1e1c546ba68d8dd8f0edb491649c1160b8d51c9c773a591a27bfc5` |
| Registry | `0x3c4e5863944f0dd69bc4afffefadd82900c57998f5bf5f86daadb0aad912f8b5` |
| Version | 1, clean publish with all current validation |
| Publish transaction | [GwRxsksxGYK4LTQxCypefkWPhQsAuFunJ6B2xaiBHpE4](https://suiscan.xyz/testnet/tx/GwRxsksxGYK4LTQxCypefkWPhQsAuFunJ6B2xaiBHpE4) |

The existing package was upgraded first (transaction and fee details in `TESTNET_DEPLOYMENT.json`) and its live smoke passed. An additional check identified that older package versions can still access the old shared registry. Therefore a clean origin/registry was published so unvalidated historical code cannot take the new registry type. The old registry had zero active proofs at the switch; its objects/history were not deleted. This is a separate deployment, not a version-3 upgrade of the old package.

This follows [Sui's documented upgrade semantics](https://docs.sui.io/develop/publish-upgrade-packages/upgrade). Future security-changing upgrades need an explicit versioning/migration design; merely pointing a frontend at a newer package does not disable historical entry points on the same shared object.

## Executed verification

- CLI 1.68.1 could query state but could not build transactions against protocol 144. Sui CLI **testnet 1.85.2** was downloaded from the official release, checked against its SHA-256 digest, and installed as `~/.local/bin/sui-testnet-1.85.2`. The older default CLI was preserved.
- Both upgrade and publish were dry-run before submission. The official faucet supplied test SUI twice. A coin was partially deposited into the same signer's address balance to consolidate gas funding. All transactions stayed on testnet.
- `sui client verify-source --json` with CLI 1.85.2 matched the active package to local source. No private keys were opened or exported; the CLI signed through its existing configuration.
- Live file storage: a harmless unique synthetic text file was uploaded to Walrus for 5 epochs with `permanent=true`. The downloaded bytes matched SHA-256. The same public blob was reused for the contract smoke tests.
- Active-package create transaction: [DJPBE3epeWhMS6RKdbrmccqcoM2D2CjtEtLPQ7Cx3Pb7](https://suiscan.xyz/testnet/tx/DJPBE3epeWhMS6RKdbrmccqcoM2D2CjtEtLPQ7Cx3Pb7).
- Active-package revoke transaction: [3kCvigafWMfoGy3DCfpeWjVPjde9EA1F43QL3ZJAWng7](https://suiscan.xyz/testnet/tx/3kCvigafWMfoGy3DCfpeWjVPjde9EA1F43QL3ZJAWng7).
- Verification succeeded between create/revoke. After revoke it returned false and the active registry count returned from 1 to 0. Invalid hash (abort 2) and duplicate (abort 0) were confirmed through simulation without submitting failing transactions.
- 14 Move tests and 18 frontend unit tests passed. 39 browser cases passed on Chromium, Firefox and WebKit. Browser tests use a mock wallet/service layer; the separate live test uses real CLI signatures and public services.

Complete structured evidence: `TESTNET_DEPLOYMENT.json`, `TESTNET_SMOKE.json`; the earlier upgrade smoke is retained in `TESTNET_UPGRADE_SMOKE.json`.

To repeat a live smoke from `frontend/` (uploads a public sample and spends test SUI for create/revoke):

```bash
SUI_BIN="$HOME/.local/bin/sui-testnet-1.85.2" npm run smoke:live
```

This command is restricted to testnet. `SMOKE_BLOB_ID` can reuse an existing public sample rather than uploading another. The CLI's active signer must have test SUI. Never send a private key or seed phrase to run this check.

## Remaining operational choices

- Frontend is live at https://instant-cygnus-se5nj4d.tmp.now. Vercel account ownership/persistent hosting still requires the user to claim it before 13:10 on 2026-12-03 (Asia/Bangkok). See `VERCEL.md`; the private claim link is not stored in this repository.
- Browser extension approval and real phone-camera QR testing on the hosted URL. The CLI cannot approve an extension on the user's device. WebKit tests are not a physical Safari/iPhone test.
- Storage retention/renewal budget and service. Five epochs is finite; neither IPFS fallback nor automatic renewal is implemented. A production retention service requires funded ownership/signing and a chosen retention policy.
- Registrant claims are not proof of authorship or legal title. Public file/metadata handling and transferable-object semantics remain as documented in `REVIEW.md`.


## Hosted verification

The public Vercel URL returned HTTP 200 and passed real gRPC registry/hash queries, local SHA-256 and a 375px mobile layout check with no page errors. Hosted Lighthouse mobile scores: Performance **97**, Accessibility **100**, Best Practices **100**, SEO **100**. Structured results are in `VERCEL_SMOKE.json` and `LIGHTHOUSE.json`.
