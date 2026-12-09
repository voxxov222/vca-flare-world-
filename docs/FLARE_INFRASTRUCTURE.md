# Genesis infrastructure and developer gateway

## Configuration
Use the existing server environment. Generate a secret locally with `openssl rand -hex 32` and set `GENESIS_DEVELOPER_API_KEY` in the server secret manager; never commit it or expose it in frontend builds. The gateway returns 503 until configured. Rotate by replacing the secret and restarting the service. This initial gateway has a single operator-managed key, not a multi-tenant billing/key management service.

Optional settings: FLARE_COSTON2_RPC, FLARE_MAINNET_RPC, GEMINI_API_KEY and GENESIS_AGENT_MODEL. RPC overrides should be trusted provider URLs. The developer API verifies chain identity and resolves contracts using the official registry. It does not provision validator nodes or issue FDC attestations.

## API examples
```sh
curl -H "X-API-Key: $GENESIS_DEVELOPER_API_KEY" "$APP_URL/api/v1/network?network=coston2"
curl -H "X-API-Key: $GENESIS_DEVELOPER_API_KEY" "$APP_URL/api/v1/price?network=coston2&symbol=FLR%2FUSD"
curl -H "X-API-Key: $GENESIS_DEVELOPER_API_KEY" "$APP_URL/api/v1/balance?network=coston2&address=0xYOUR_ADDRESS"
curl -H "X-API-Key: $GENESIS_DEVELOPER_API_KEY" "$APP_URL/api/v1/receipt?network=coston2&hash=0xYOUR_HASH"
```
Replace placeholders with valid addresses and hashes. Coston2 is default; mainnet is explicit. Supported price symbols are FLR/USD, BTC/USD, ETH/USD and XRP/USD. Stale prices are labeled; do not use them for settlement. Receipt status is not an attestation or proof of payment of an invoice. API limits are process-local, 30 requests/minute/IP; use a distributed gateway for multi-instance deployment.

## World usage
Enter Flare Network Centre and select Infrastructure & API Studio. Check infrastructure and inspect real registry results. Use your operator-issued key in the request sandbox (not persisted). Headquarters includes Agent Bot Foundry; custom workers share existing workspace persistence and can attach live read-only chain evidence when preparing a task. They cannot execute external operations. Character Studio applies suit, armor, accent and helmet settings to the playable avatar and persists locally; only accent syncs to peers.

## Pre-release checks
- Run dependency installation, npm run lint and npm run build in a compatible runtime.
- Verify 503 without key, 401 with incorrect key, 400 for unsupported network/inputs, 429 at limit and successful testnet queries.
- Test incorrect RPC chain, stale price/block handling and unavailable registry entries.
- Test bot creation/editing, workspace restore, live context failures and Gemini credentials.
- Test character colors, helmet styles, reload, movement and all graphics presets.
- Before commercial launch: authenticated per-tenant key issuance/revocation, distributed rate limiting, metering, billing, monitoring, security review and production deployment.

Official references: https://dev.flare.network/network/guides/flare-contracts-registry and https://dev.flare.network/developers
