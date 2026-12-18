import { Contract, JsonRpcProvider, formatUnits, isAddress } from 'ethers';
import mainnet from '../deployments/mainnet-faucet.json' with { type: 'json' };
import sepolia from '../deployments/sepolia-faucet.json' with { type: 'json' };

const networks = new Map([
  ['1', {
    ...mainnet,
    name: 'Ethereum mainnet',
    rpc: 'https://ethereum-rpc.publicnode.com',
    explorer: 'https://etherscan.io',
  }],
  ['11155111', {
    ...sepolia,
    name: 'Sepolia testnet',
    rpc: 'https://ethereum-sepolia-rpc.publicnode.com',
    explorer: 'https://sepolia.etherscan.io',
  }],
]);
const tokenAbi = [
  'function totalSupply() view returns (uint256)',
  'function balanceOf(address account) view returns (uint256)',
];
const networkSelect = document.querySelector('#network');
const status = document.querySelector('#status');
const totalSupply = document.querySelector('#total-supply');
const faucetBalance = document.querySelector('#faucet-balance');
const balanceForm = document.querySelector('#balance-form');
const walletAddress = document.querySelector('#wallet-address');
const balanceStatus = document.querySelector('#balance-status');
const walletBalance = document.querySelector('#wallet-balance');
const explorerToken = document.querySelector('#explorer-token');
let loadVersion = 0;

function formatTokenAmount(amount) {
  return `${new Intl.NumberFormat(undefined, { maximumFractionDigits: 4 }).format(Number(formatUnits(amount, 18)))} CROUTON`;
}

async function loadNetworkData() {
  const version = ++loadVersion;
  const network = networks.get(networkSelect.value);
  if (!network) {
    status.textContent = 'Selected network is not supported.';
    return;
  }

  status.textContent = `Reading ${network.name}…`;
  totalSupply.textContent = '—';
  faucetBalance.textContent = '—';
  walletBalance.hidden = true;
  balanceStatus.textContent = '';
  explorerToken.href = `${network.explorer}/token/${network.token}`;

  const provider = new JsonRpcProvider(network.rpc, Number(network.chainId));
  const token = new Contract(network.token, tokenAbi, provider);
  try {
    const [supply, reserves] = await Promise.all([
      token.totalSupply(),
      token.balanceOf(network.contract),
    ]);
    if (version !== loadVersion) return;
    totalSupply.textContent = formatTokenAmount(supply);
    faucetBalance.textContent = formatTokenAmount(reserves);
    status.textContent = `${network.name} · Live data`;
    if (walletAddress.value.trim()) await checkWalletBalance(network, token, version);
  } catch (error) {
    if (version !== loadVersion) return;
    status.textContent = `Could not load ${network.name} data. ${error.shortMessage || error.message}`;
  }
}

async function checkWalletBalance(network, token, version = loadVersion) {
  const address = walletAddress.value.trim();
  if (!isAddress(address)) {
    walletBalance.hidden = true;
    balanceStatus.textContent = 'Enter a valid Ethereum address.';
    return;
  }

  balanceStatus.textContent = 'Reading wallet balance…';
  walletBalance.hidden = true;
  try {
    const balance = await token.balanceOf(address);
    if (version !== loadVersion) return;
    walletBalance.textContent = `${address}: ${formatTokenAmount(balance)}`;
    walletBalance.hidden = false;
    balanceStatus.textContent = `${network.name} balance`;
  } catch (error) {
    if (version !== loadVersion) return;
    balanceStatus.textContent = `Could not load this balance. ${error.shortMessage || error.message}`;
  }
}

networkSelect.addEventListener('change', loadNetworkData);
balanceForm.addEventListener('submit', (event) => {
  event.preventDefault();
  const network = networks.get(networkSelect.value);
  if (!network) {
    balanceStatus.textContent = 'Selected network is not supported.';
    return;
  }
  const provider = new JsonRpcProvider(network.rpc, Number(network.chainId));
  const token = new Contract(network.token, tokenAbi, provider);
  void checkWalletBalance(network, token);
});

void loadNetworkData();
