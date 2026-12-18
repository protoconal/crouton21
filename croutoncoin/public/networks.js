import sepolia from '../deployments/sepolia-faucet.json' with { type: 'json' };
import mainnet from '../deployments/mainnet-faucet.json' with { type: 'json' };

const networks = [
  { ...sepolia, name: 'Sepolia', gas: 'Sepolia test ETH' },
  { ...mainnet, name: 'Ethereum mainnet', gas: 'real ETH' },
];

export function getNetwork(chainId) {
  return networks.find((network) => BigInt(network.chainId) === chainId);
}
