import { Contract, JsonRpcProvider, formatUnits, isAddress } from 'ethers';
import { getNetwork, networks } from './networks.js';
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

for (const network of networks) {
  const option = document.createElement('option');
  option.value = String(network.chainId);
  option.textContent = network.chainId === 11155111
    ? 'Sepolia testnet'
    : network.name;
  networkSelect.append(option);
}

function formatTokenAmount(amount) {
  return `${new Intl.NumberFormat(undefined, { maximumFractionDigits: 4 }).format(Number(formatUnits(amount, 18)))} CROUTON`;
}

async function loadNetworkData() {
  const version = ++loadVersion;
  const network = getNetwork(networkSelect.value);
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
  const network = getNetwork(networkSelect.value);
  if (!network) {
    balanceStatus.textContent = 'Selected network is not supported.';
    return;
  }
  const provider = new JsonRpcProvider(network.rpc, Number(network.chainId));
  const token = new Contract(network.token, tokenAbi, provider);
  void checkWalletBalance(network, token);
});

void loadNetworkData();
