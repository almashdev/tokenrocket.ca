# 0158: the break-glass secret is encrypted, three coins more, payment links checked (REQ-003, REQ-023)

## Break-glass sign-in
- The authenticator secret in `app.local_admin` was stored in the clear (audit 2026-11, finding 9). It is now `v1.<nonce>.<ciphertext>`, AES-256-GCM with a fresh nonce (the kit's `encryptField`). The key is made from `SESSION_SECRET` for this one purpose (HKDF-SHA256). No new setting.
- A secret from before still signs in, and that sign-in writes it back encrypted (`app.local_admin_seal`, in the audit log). `scripts/local-admin.ts on` stores a new one encrypted and needs `SESSION_SECRET` in its environment. `app.local_admin_set` refuses a secret in the clear.
- When the key does not fit, nobody gets in: the page says sign-in is not set up, the try is in the audit log, and the server log says to run the script again. No message holds a secret.
- After a change of `SESSION_SECRET`, run the script again. An image from before 0158 cannot read an encrypted secret: after a rollback, break-glass stays shut until the newer image is back.

## Coins
- The coin list feeds the information pages `/crypto/<coin>`, `/crypto-list/<letter>`, the search there and the sitemap files. It is the kit's open list (CoinGecko ids, names, symbols, networks). It is not the list of coins a client pays in: that is `app.crypto_asset`, unchanged.
- Arbitrum (ARB), Pepe (PEPE) and LayerZero (ZRO) are added in `src/lib/seo-grid/coins-added.ts`, with the contract, the official site and the decimals on their pages. Move them to the kit's list at its next build; a coin the kit holds is not added twice.
- Sources, read on Jan 2 2027:
  - ARB: both contracts, docs.arbitrum.foundation/deployment-addresses. Site and decimals: arbiscan.io token page. The bridged copy on Arbitrum Nova is left out, because the list has no name for that network.
  - PEPE: the contract, www.pepe.vip. Decimals: etherscan.io token page.
  - ZRO: the seven networks, the LayerZero Foundation's ZRO claim article (info.layerzero.foundation). The address, site and decimals: etherscan.io token page (verified source). The same address on each of the seven networks: the open list github.com/trustwallet/assets. LayerZero's own documents, as far as we read them, do not print the address.

## Payment links
- The links for USDT and USDC on Ethereum and USDC on Base were read against EIP-681 (eips.ethereum.org/EIPS/eip-681): token contract, chain id, `transfer`, `address`, `uint256` in the smallest unit. They were right, and the contracts are the issuers' own (Circle and Tether pages). Nothing changed but the tests, one per coin and network. USDT on Base is not offered: Tether does not list one.
- The page already shows the exact amount and the address with a Copy button each, and a warning to use only the named network.

Test: src/server/local-admin.test.ts, db/tests/63_break_glass_sealed.sql, scripts/smoke.ts, src/lib/seo-grid/crypto.test.ts, src/lib/crypto/amount.test.ts
