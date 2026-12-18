import sepolia from '../deployments/sepolia-faucet.json' with { type: 'json' };
import mainnet from '../deployments/mainnet-faucet.json' with { type: 'json' };

export const networks = [
  {
    ...mainnet,
    name: 'Ethereum mainnet',
    gas: 'real ETH',
    rpc: 'https://ethereum-rpc.publicnode.com',
    explorer: 'https://etherscan.io',
  },
  {
    ...sepolia,
    name: 'Sepolia',
    gas: 'Sepolia test ETH',
    rpc: 'https://ethereum-sepolia-rpc.publicnode.com',
    explorer: 'https://sepolia.etherscan.io',
  },
];

export function getNetwork(chainId) {
  const numericChainId = typeof chainId === 'bigint' ? chainId : BigInt(chainId);
  return networks.find((network) => BigInt(network.chainId) === numericChainId);
}
