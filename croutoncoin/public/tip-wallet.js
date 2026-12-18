import { getAddress, isAddress, ZeroAddress } from 'ethers';

export const tipWalletAddress = '0x4EE026dd9Da2B6b8E05aC34C643974c99c2ea420';

export function resolveTipWallet(address, faucet, token) {
  if (address === null) return { state: 'unconfigured' };
  if (typeof address !== 'string' || !isAddress(address)) return { state: 'invalid' };
  const normalised = getAddress(address);
  if ([ZeroAddress, faucet, token].some((blocked) => blocked?.toLowerCase() === normalised.toLowerCase())) {
    return { state: 'invalid' };
  }
  return { state: 'ready', address: normalised };
}
