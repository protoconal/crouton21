import { BrowserProvider, Contract, formatUnits } from 'ethers';
import { getNetwork } from './networks.js';
import { resolveTipWallet, tipWalletAddress } from './tip-wallet.js';

const sepolia = getNetwork(11155111n);
const abi = [
  'function claim(string phrase)',
  'function nextClaimAt(address account) view returns (uint256)',
  'error InvalidPhrase()',
  'error CoolingDown(uint256 availableAt)',
  'error InsufficientFunds()',
  'event Claimed(address indexed recipient, uint256 amount, uint256 nextClaimAt)',
];
const connect = document.querySelector('#connect');
const wallet = document.querySelector('#wallet');
const form = document.querySelector('#claim');
const claimButton = form.querySelector('button');
const result = document.querySelector('#result');
const tipAddress = document.querySelector('#tip-address');
const tipCopy = document.querySelector('#tip-copy');
const tipStatus = document.querySelector('#tip-status');
const tipToken = document.querySelector('#tip-token');
const tipWallet = resolveTipWallet(tipWalletAddress, sepolia.contract, sepolia.token);
tipToken.textContent = sepolia.token;
tipToken.href = `https://sepolia.etherscan.io/token/${sepolia.token}`;
if (tipWallet.state === 'ready') {
  tipAddress.textContent = tipWallet.address;
  tipCopy.disabled = false;
} else if (tipWallet.state === 'invalid') {
  tipAddress.textContent = 'Tip wallet configuration is invalid. No address is available.';
}
tipCopy.addEventListener('click', async () => {
  if (tipWallet.state !== 'ready') return;
  try {
    await navigator.clipboard.writeText(tipWallet.address);
    tipStatus.textContent = 'Tip address copied.';
  } catch {
    tipStatus.textContent = 'Clipboard unavailable. Select and copy the address manually.';
  }
});
let provider;
let account;
let deployment;
let walletVersion = 0;

function resetWallet(message) {
  walletVersion++;
  provider = undefined;
  account = undefined;
  deployment = undefined;
  claimButton.disabled = true;
  wallet.textContent = message;
}

if (window.ethereum?.on) {
  window.ethereum.on('accountsChanged', () => resetWallet('Wallet changed. Connect again.'));
  window.ethereum.on('chainChanged', () => resetWallet('Network changed. Connect again.'));
}

connect.addEventListener('click', async () => {
  result.textContent = '';
  if (!window.ethereum) {
    result.textContent = 'Open this page in a browser with an Ethereum wallet.';
    return;
  }
  connect.disabled = true;
  const version = walletVersion;
  try {
    const candidate = new BrowserProvider(window.ethereum);
    const accounts = await candidate.send('eth_requestAccounts', []);
    const network = getNetwork((await candidate.getNetwork()).chainId);
    if (!network) throw new Error('Switch your wallet to Ethereum mainnet or Sepolia.');
    if (!accounts.length) throw new Error('No wallet account was selected.');
    if (version !== walletVersion) throw new Error('Wallet or network changed. Connect again.');
    provider = candidate;
    account = accounts[0];
    deployment = network;
    wallet.textContent = `Connected on ${network.name}: ${account}. Claims use ${network.gas} for gas.`;
    claimButton.disabled = false;
  } catch (error) {
    resetWallet('No wallet connected.');
    result.textContent = error.shortMessage || error.message;
  } finally {
    connect.disabled = false;
  }
});

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (!provider || !account || !deployment) return;
  const phrase = form.elements.code.value.trim().replace(/\s+/g, ' ').toLowerCase();
  if (!phrase) {
    result.textContent = 'Enter the signal phrase.';
    return;
  }
  const activeProvider = provider;
  const activeAccount = account;
  const activeDeployment = deployment;
  claimButton.disabled = true;
  result.textContent = `Review the claim in your wallet. You will pay ${activeDeployment.gas} for gas.`;
  let submitted = false;
  try {
    const signer = await activeProvider.getSigner(activeAccount);
    const chainId = (await activeProvider.getNetwork()).chainId;
    if (provider !== activeProvider || account !== activeAccount || deployment !== activeDeployment
      || chainId !== BigInt(activeDeployment.chainId)) {
      throw new Error('Wallet or network changed. Connect again.');
    }
    const faucet = new Contract(activeDeployment.contract, abi, signer);
    const tx = await faucet.claim(phrase, { chainId: activeDeployment.chainId });
    submitted = true;
    result.textContent = `Transaction submitted: ${tx.hash}. Waiting for confirmation.`;
    const receipt = await tx.wait();
    const claimed = receipt.logs
      .filter((log) => log.address.toLowerCase() === activeDeployment.contract.toLowerCase())
      .map((log) => faucet.interface.parseLog(log))
      .find((event) => event?.name === 'Claimed' && event.args.recipient.toLowerCase() === activeAccount.toLowerCase());
    if (!claimed) throw new Error('The confirmed transaction did not contain the expected claim event.');
    result.textContent = `Confirmed: ${formatUnits(claimed.args.amount, 18)} CROUTON. Transaction: ${tx.hash}`;
  } catch (error) {
    result.textContent = submitted
      ? 'The claim was submitted but could not be verified here. Check your wallet activity before retrying.'
      : `Claim was not confirmed. Check your wallet activity before retrying. ${error.shortMessage || error.message}`;
  } finally {
    claimButton.disabled = !provider || !account || !deployment;
  }
});
