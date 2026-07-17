/* eslint-disable @typescript-eslint/no-explicit-any */
import {
  rpc,
  Address,
  scValToNative,
  nativeToScVal,
  TransactionBuilder,
  Networks as StellarNetworks,
  Operation,
  Transaction,
  Account,
  Keypair,
} from '@stellar/stellar-sdk';

const networkPassphrase = StellarNetworks.TESTNET;
const rpcUrl = process.env.NEXT_PUBLIC_STELLAR_RPC_URL || 'https://soroban-testnet.stellar.org:443';
export const tokenContractAddress = process.env.NEXT_PUBLIC_TOKEN_CONTRACT_ADDRESS || '';
export const vaultContractAddress = process.env.NEXT_PUBLIC_STREAM_CONTRACT_ADDRESS || ''; // using baseline env name to preserve config but bind to new logic

export const server = new rpc.Server(rpcUrl);

let initialized = false;
let kitModule: any = null;

async function getWalletKitModule() {
  if (typeof window === 'undefined') return null;
  if (!kitModule) {
    try {
      const kit = await import('@creit.tech/stellar-wallets-kit');
      const utils = await import('@creit.tech/stellar-wallets-kit/modules/utils');
      const types = await import('@creit.tech/stellar-wallets-kit/types');
      kitModule = {
        StellarWalletsKit: kit.StellarWalletsKit,
        defaultModules: utils.defaultModules,
        Networks: types.Networks,
      };
    } catch (err) {
      console.error('Failed to dynamically load stellar-wallets-kit:', err);
    }
  }
  return kitModule;
}

export async function initKit() {
  if (typeof window === 'undefined') return;
  if (!initialized) {
    const mod = await getWalletKitModule();
    if (mod) {
      mod.StellarWalletsKit.init({
        modules: mod.defaultModules(),
        network: mod.Networks.TESTNET,
      });
      initialized = true;
    }
  }
}

export async function connectWallet(): Promise<string> {
  await initKit();
  const mod = await getWalletKitModule();
  if (!mod) throw new Error('Wallet kit not available on server');
  try {
    const { address } = await mod.StellarWalletsKit.authModal();
    return address;
  } catch (error) {
    console.error('Wallet connection rejected or closed:', error);
    throw error;
  }
}

export async function getConnectedAddress(): Promise<string> {
  await initKit();
  const mod = await getWalletKitModule();
  if (!mod) return '';
  try {
    const { address } = await mod.StellarWalletsKit.getAddress();
    return address;
  } catch {
    return '';
  }
}

export async function disconnectWallet(): Promise<void> {
  await initKit();
  const mod = await getWalletKitModule();
  if (!mod) return;
  try {
    await mod.StellarWalletsKit.disconnect();
  } catch (error) {
    console.error('Disconnect error:', error);
  }
}

export async function getTokenBalance(userAddress: string): Promise<number> {
  if (!userAddress || !tokenContractAddress) return 0;
  try {
    const operation = Operation.invokeContractFunction({
      contract: tokenContractAddress,
      function: 'balance',
      args: [new Address(userAddress).toScVal()],
    });

    const tx = new TransactionBuilder(
      new Account(userAddress, '0'),
      { networkPassphrase, fee: '100' }
    )
      .addOperation(operation)
      .setTimeout(30)
      .build();

    const sim = await server.simulateTransaction(tx);
    if (rpc.Api.isSimulationSuccess(sim) && sim.result?.retval) {
      const balanceVal = scValToNative(sim.result.retval);
      return Number(balanceVal) / 10000000;
    }
    return 0;
  } catch (error) {
    console.error('Error fetching balance:', error);
    return 0;
  }
}

export interface VaultInfo {
  id: number;
  depositor: string;
  beneficiary: string;
  principal: number;
  startTime: number;
  duration: number;
  withdrawnAmount: number;
  token: string;
}

export async function getVaultDetails(vaultId: number): Promise<VaultInfo | null> {
  if (!vaultContractAddress) return null;
  try {
    const dummyAccount = 'GAVAX3CT3G2XGKNXLMAP6R6IGRVQJHP6CBVOKNJVEWXONO2ZPQYPBXCM';
    const operation = Operation.invokeContractFunction({
      contract: vaultContractAddress,
      function: 'get_vault',
      args: [nativeToScVal(BigInt(vaultId), { type: 'u64' })],
    });

    const tx = new TransactionBuilder(
      new Account(dummyAccount, '0'),
      { networkPassphrase, fee: '100' }
    )
      .addOperation(operation)
      .setTimeout(30)
      .build();

    const sim = await server.simulateTransaction(tx);
    if (rpc.Api.isSimulationSuccess(sim) && sim.result?.retval) {
      const nativeObj = scValToNative(sim.result.retval);
      return {
        id: vaultId,
        depositor: nativeObj.depositor,
        beneficiary: nativeObj.beneficiary,
        principal: Number(nativeObj.principal) / 10000000,
        startTime: Number(nativeObj.start_time),
        duration: Number(nativeObj.duration),
        withdrawnAmount: Number(nativeObj.withdrawn_amount) / 10000000,
        token: nativeObj.token,
      };
    }
    return null;
  } catch (error) {
    console.error(`Error fetching vault details for id ${vaultId}:`, error);
    return null;
  }
}

export async function getMaturedAmount(vaultId: number): Promise<number> {
  if (!vaultContractAddress) return 0;
  try {
    const dummyAccount = 'GAVAX3CT3G2XGKNXLMAP6R6IGRVQJHP6CBVOKNJVEWXONO2ZPQYPBXCM';
    const operation = Operation.invokeContractFunction({
      contract: vaultContractAddress,
      function: 'matured_balance',
      args: [nativeToScVal(BigInt(vaultId), { type: 'u64' })],
    });

    const tx = new TransactionBuilder(
      new Account(dummyAccount, '0'),
      { networkPassphrase, fee: '100' }
    )
      .addOperation(operation)
      .setTimeout(30)
      .build();

    const sim = await server.simulateTransaction(tx);
    if (rpc.Api.isSimulationSuccess(sim) && sim.result?.retval) {
      return Number(scValToNative(sim.result.retval)) / 10000000;
    }
    return 0;
  } catch (error) {
    console.error(`Error fetching matured amount for id ${vaultId}:`, error);
    return 0;
  }
}

export async function listVaultsFor(userAddress: string): Promise<number[]> {
  if (!userAddress || !vaultContractAddress) return [];
  try {
    const operation = Operation.invokeContractFunction({
      contract: vaultContractAddress,
      function: 'list_user_vaults',
      args: [new Address(userAddress).toScVal()],
    });

    const tx = new TransactionBuilder(
      new Account(userAddress, '0'),
      { networkPassphrase, fee: '100' }
    )
      .addOperation(operation)
      .setTimeout(30)
      .build();

    const sim = await server.simulateTransaction(tx);
    if (rpc.Api.isSimulationSuccess(sim) && sim.result?.retval) {
      const list = scValToNative(sim.result.retval);
      if (Array.isArray(list)) {
        return list.map(item => Number(item));
      }
    }
    return [];
  } catch (error) {
    console.error('Error listing user vaults:', error);
    return [];
  }
}

async function prepareAndSubmitTx(
  userAddress: string,
  operation: any
): Promise<string> {
  await initKit();
  const mod = await getWalletKitModule();
  if (!mod) throw new Error('Wallet kit not available');

  const sourceAccount = await server.getAccount(userAddress);
  let tx = new TransactionBuilder(sourceAccount, {
    networkPassphrase,
    fee: '100',
  })
    .addOperation(operation)
    .setTimeout(60)
    .build();

  tx = await server.prepareTransaction(tx);

  const { signedTxXdr } = await mod.StellarWalletsKit.signTransaction(tx.toXDR(), {
    networkPassphrase,
    address: userAddress,
  });

  const signedTx = TransactionBuilder.fromXDR(signedTxXdr, networkPassphrase) as Transaction;
  const submitResult = await server.sendTransaction(signedTx);

  if (submitResult.status === 'ERROR') {
    throw new Error((submitResult as any).errorResultXdr || (submitResult as any).errorResult?.result?.switch?.name || 'Transaction rejected by network');
  }

  let status: any = submitResult.status;
  const txHash = submitResult.hash;

  while (status === 'PENDING') {
    await new Promise((resolve) => setTimeout(resolve, 1500));
    const txStatus = await server.getTransaction(txHash);
    status = txStatus.status;
    if (status === 'SUCCESS') {
      return txHash;
    }
    if (status === 'FAILED') {
      throw new Error('Transaction execution failed on chain');
    }
  }

  return txHash;
}

export async function openVault(
  depositor: string,
  beneficiary: string,
  principal: number,
  duration: number
): Promise<string> {
  const operation = Operation.invokeContractFunction({
    contract: vaultContractAddress,
    function: 'open_vault',
    args: [
      new Address(depositor).toScVal(),
      new Address(beneficiary).toScVal(),
      new Address(tokenContractAddress).toScVal(),
      nativeToScVal(BigInt(Math.floor(principal * 10000000)), { type: 'i128' }),
      nativeToScVal(BigInt(duration), { type: 'u64' }),
    ],
  });

  return prepareAndSubmitTx(depositor, operation);
}

export async function releaseFromVault(
  beneficiary: string,
  vaultId: number
): Promise<string> {
  const operation = Operation.invokeContractFunction({
    contract: vaultContractAddress,
    function: 'release_matured',
    args: [nativeToScVal(BigInt(vaultId), { type: 'u64' })],
  });

  return prepareAndSubmitTx(beneficiary, operation);
}

export async function terminateVault(
  depositor: string,
  vaultId: number
): Promise<string> {
  const operation = Operation.invokeContractFunction({
    contract: vaultContractAddress,
    function: 'terminate_vault',
    args: [nativeToScVal(BigInt(vaultId), { type: 'u64' })],
  });

  return prepareAndSubmitTx(depositor, operation);
}

export async function registerAssetInWallet(): Promise<void> {
  if (typeof window === 'undefined') return;
  const { addToken, getNetwork } = await import('@stellar/freighter-api');
  
  const networkDetails = await getNetwork();
  if (networkDetails.network !== 'TESTNET') {
    throw new Error('Freighter network is not set to TESTNET. Please set your Freighter wallet network to Testnet first.');
  }

  await addToken({
    contractId: tokenContractAddress,
    networkPassphrase: networkPassphrase,
  });
}

export async function mintAsset(recipient: string, amount: number): Promise<string> {
  const adminSecret = process.env.NEXT_PUBLIC_DEPLOYER_SECRET || 'SACHTEYLV64OD2RPCVQ2VIKKGMFVJ7S5UY45TV23DZKXYPG5CCGYPOP4';
  const adminKeypair = Keypair.fromSecret(adminSecret);
  const adminAddress = adminKeypair.publicKey();

  const operation = Operation.invokeContractFunction({
    contract: tokenContractAddress,
    function: 'mint',
    args: [
      new Address(recipient).toScVal(),
      nativeToScVal(BigInt(Math.floor(amount * 10000000)), { type: 'i128' }),
    ],
  });

  const sourceAccount = await server.getAccount(adminAddress);
  let tx = new TransactionBuilder(sourceAccount, {
    networkPassphrase,
    fee: '500',
  })
    .addOperation(operation)
    .setTimeout(60)
    .build();

  tx = await server.prepareTransaction(tx);
  tx.sign(adminKeypair);

  const submitResult = await server.sendTransaction(tx);
  if (submitResult.status === 'ERROR') {
    throw new Error((submitResult as any).errorResultXdr || 'Mint transaction failed');
  }

  let status: any = submitResult.status;
  const txHash = submitResult.hash;

  while (status === 'PENDING') {
    await new Promise((resolve) => setTimeout(resolve, 1500));
    const txStatus = await server.getTransaction(txHash);
    status = txStatus.status;
    if (status === 'SUCCESS') {
      return txHash;
    }
    if (status === 'FAILED') {
      throw new Error('Minting failed on chain');
    }
  }

  return txHash;
}
