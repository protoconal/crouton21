# Crouton Coin

The static site has a landing page at `/croutoncoin/`, the read-only token
tracker at `/croutoncoin/tracker/`, and the faucet at
`/croutoncoin/faucet/`. The tracker reads token supply, faucet reserves, and
optional wallet balances from public Ethereum RPC endpoints; it does not
connect to a wallet or display market prices.

The canonical token is deployed to [Sepolia](./deployments/sepolia.json).
The faucet is a separate, self-contained contract, deployed and initially
funded with 10 million CROUTON on [Sepolia](./deployments/sepolia-faucet.json).
The [token](./deployments/mainnet-token.json) and
[faucet](./deployments/mainnet-faucet.json) are also deployed on Ethereum
mainnet; the faucet was initially funded with 10 million CROUTON. There is no
backend, bridge, or Solana deployment. The static frontend supports Ethereum
mainnet and Sepolia and must be published separately.

The relay 21 phrase unlocks 3–5 whole CROUTON once per wallet every 15
minutes on each network. Claims go to the calling wallet, which pays the
network's gas fee; mainnet gas costs real ETH. The phrase
and claim transactions are public, and anyone can bypass the cooldown using
additional wallets. The pseudo-random amount is manipulable and is not suitable
for valuable assets. Test CROUTON has no promised value.

The faucet has **no administrator, pause, or withdrawal**. Tokens sent to it
are permanently locked except for claims; anyone with the phrase can drain the
balance using multiple wallets. If fewer than three whole tokens remain, they
cannot be claimed. Other tokens sent to the contract are also unrecoverable.
Review and test the contract independently before funding it, especially on
mainnet.

## Development

Run `npm ci` in this directory, then `npm test` to compile the contracts and
exercise claims on a local EVM. `npm run build` builds the static landing, tracker, and faucet;
the root site build includes them under `/croutoncoin/`. `npm pack` runs the
same build. Minification is not encryption and does not hide the phrase or
on-chain code. Never put wallet keys in browser assets or this repository.

To enable optional tips, set `tipWalletAddress` in `public/tip-wallet.js` to a
separate public Ethereum wallet address and rebuild the site. Leave it `null`
to keep tips disabled. The page displays the same address for Sepolia test ETH
and test CROUTON; it does not initiate transfers. Invalid addresses, the token
contract, and the faucet contract are rejected to reduce accidental losses.
Only use an address able to receive the relevant assets.

Update the faucet deployment record only after verifying the on-chain contract,
its token address, and transaction. Fund it by transferring test CROUTON
directly to the faucet address; this transfer cannot be undone. Host `dist/`
from the root site build on Cloudflare Pages or another static host.
