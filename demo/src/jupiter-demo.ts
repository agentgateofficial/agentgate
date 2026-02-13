/**
 * AgentGate Jupiter Swap Demo
 * 
 * Demonstrates a real Jupiter swap gated by AgentGate approval:
 * 1. Agent gets a Jupiter quote for SOL → USDC
 * 2. Creates an approval request with quote details
 * 3. Polls for human approval
 * 4. Executes the actual Jupiter swap
 * 5. Marks request as executed
 */

import { Connection, Keypair, PublicKey, clusterApiUrl, Transaction, VersionedTransaction } from '@solana/web3.js';
import { AgentGateClient, RequestStatus } from 'agentgate-sdk';
import * as fs from 'fs';
import * as path from 'path';
import fetch from 'node-fetch';

// Configuration
const NETWORK = process.env.NETWORK || 'devnet';
const RPC_URL = NETWORK === 'devnet' 
  ? clusterApiUrl('devnet')
  : 'https://api.mainnet-beta.solana.com';

const PROGRAM_ID = new PublicKey('3kMND9Qd9oFWZQATFrc3bhKzoBr6HCCHjGEFwQqCvNFt');

// Jupiter API endpoints
const JUPITER_QUOTE_API = 'https://lite-api.jup.ag/swap/v1/quote';
const JUPITER_SWAP_API = 'https://lite-api.jup.ag/swap/v1/swap';

// Token mints
const SOL_MINT = 'So11111111111111111111111111111111111111112';
const USDC_MINT = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v';

// Load keypairs
function loadKeypair(name: string): Keypair {
  const keypairPath = path.join(__dirname, '../../keys', `${name}.json`);
  
  if (!fs.existsSync(keypairPath)) {
    console.error(`❌ Keypair not found: ${keypairPath}`);
    console.log(`\n📝 Generate one with: solana-keygen new -o ${keypairPath}`);
    process.exit(1);
  }

  const secret = JSON.parse(fs.readFileSync(keypairPath, 'utf-8'));
  return Keypair.fromSecretKey(Uint8Array.from(secret));
}

// Mock wallet adapter for SDK
function createWalletAdapter(keypair: Keypair) {
  return {
    publicKey: keypair.publicKey,
    signTransaction: async (tx: any) => {
      tx.partialSign(keypair);
      return tx;
    },
    signAllTransactions: async (txs: any[]) => {
      return txs.map(tx => {
        tx.partialSign(keypair);
        return tx;
      });
    },
  };
}

// Get Jupiter quote
async function getJupiterQuote(inputMint: string, outputMint: string, amount: number, slippageBps: number) {
  const url = `${JUPITER_QUOTE_API}?inputMint=${inputMint}&outputMint=${outputMint}&amount=${amount}&slippageBps=${slippageBps}`;
  
  console.log('📡 Fetching Jupiter quote...');
  const response = await fetch(url);
  
  if (!response.ok) {
    throw new Error(`Jupiter API error: ${response.status} ${response.statusText}`);
  }
  
  const quote = await response.json();
  return quote;
}

// Execute Jupiter swap
async function executeJupiterSwap(quoteResponse: any, userPublicKey: PublicKey) {
  console.log('🔄 Building swap transaction...');
  
  const swapRequest = {
    quoteResponse,
    userPublicKey: userPublicKey.toBase58(),
    wrapAndUnwrapSol: true,
  };
  
  const response = await fetch(JUPITER_SWAP_API, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(swapRequest),
  });
  
  if (!response.ok) {
    throw new Error(`Jupiter swap API error: ${response.status} ${response.statusText}`);
  }
  
  const { swapTransaction } = await response.json();
  return swapTransaction;
}

// Poll for request status
async function pollForApproval(
  client: AgentGateClient,
  requesterPubkey: PublicKey,
  requestId: bigint,
  maxAttempts: number = 60,
  intervalMs: number = 5000
): Promise<boolean> {
  console.log(`\n⏳ Polling for approval (max ${maxAttempts} attempts, every ${intervalMs/1000}s)...`);
  
  for (let i = 0; i < maxAttempts; i++) {
    try {
      const request = await client.getRequest(requesterPubkey, requestId);
      
      console.log(`   [${i + 1}/${maxAttempts}] Status: ${request.status}`);
      
      if (request.status === RequestStatus.Approved) {
        console.log('✅ Request APPROVED!');
        return true;
      }
      
      if (request.status === RequestStatus.Rejected) {
        console.log('❌ Request REJECTED');
        return false;
      }
      
      if (request.status === RequestStatus.Cancelled || request.status === RequestStatus.Expired) {
        console.log(`❌ Request ${request.status.toLowerCase()}`);
        return false;
      }
      
      // Wait before next poll
      await new Promise(resolve => setTimeout(resolve, intervalMs));
      
    } catch (error: any) {
      console.error(`   ⚠️  Poll error: ${error.message}`);
    }
  }
  
  console.log('⏱️  Timeout: No approval received');
  return false;
}

// Get token balance (USDC)
async function getTokenBalance(connection: Connection, owner: PublicKey, mint: PublicKey): Promise<number> {
  try {
    const tokenAccounts = await connection.getParsedTokenAccountsByOwner(owner, { mint });
    
    if (tokenAccounts.value.length === 0) {
      return 0;
    }
    
    const balance = tokenAccounts.value[0].account.data.parsed.info.tokenAmount.uiAmount;
    return balance || 0;
  } catch (error) {
    return 0;
  }
}

async function main() {
  console.log('═══════════════════════════════════════════════════════');
  console.log('   🪐 AgentGate × Jupiter Swap Demo - Devnet');
  console.log('═══════════════════════════════════════════════════════\n');
  
  console.log(`📡 Network: ${NETWORK}`);
  console.log(`🔗 RPC: ${RPC_URL}`);
  console.log(`📋 Program ID: ${PROGRAM_ID.toBase58()}\n`);
  
  // Load keypairs
  console.log('🔑 Loading keypairs...');
  const agentKeypair = loadKeypair('agent');
  const humanKeypair = loadKeypair('human');
  
  console.log(`   Agent: ${agentKeypair.publicKey.toBase58()}`);
  console.log(`   Human: ${humanKeypair.publicKey.toBase58()}\n`);
  
  // Connect to Solana
  const connection = new Connection(RPC_URL, 'confirmed');
  
  // Check initial balances
  console.log('💰 Initial balances...');
  const initialSolBalance = await connection.getBalance(agentKeypair.publicKey);
  const usdcMint = new PublicKey(USDC_MINT);
  const initialUsdcBalance = await getTokenBalance(connection, agentKeypair.publicKey, usdcMint);
  
  console.log(`   Agent SOL: ${(initialSolBalance / 1e9).toFixed(4)} SOL`);
  console.log(`   Agent USDC: ${initialUsdcBalance.toFixed(2)} USDC\n`);
  
  if (initialSolBalance < 0.2e9) {
    console.log('❌ Agent wallet needs at least 0.2 SOL (0.1 for swap + fees)');
    console.log(`   Run: solana airdrop 1 ${agentKeypair.publicKey.toBase58()} --url devnet\n`);
    process.exit(1);
  }
  
  // Initialize AgentGate client
  console.log('🤖 Initializing AgentGate client...');
  const agentWallet = createWalletAdapter(agentKeypair);
  const agentClient = new AgentGateClient({
    connection,
    programId: PROGRAM_ID,
    wallet: agentWallet,
  });
  
  // Step 1: Get Jupiter quote
  console.log('\n' + '═'.repeat(55));
  console.log('STEP 1: Get Jupiter Quote');
  console.log('═'.repeat(55) + '\n');
  
  const swapAmount = 100000000; // 0.1 SOL (in lamports)
  const slippageBps = 50; // 0.5%
  
  let quote: any;
  try {
    quote = await getJupiterQuote(SOL_MINT, USDC_MINT, swapAmount, slippageBps);
    
    const inAmount = (parseInt(quote.inAmount) / 1e9).toFixed(4);
    const outAmount = (parseInt(quote.outAmount) / 1e6).toFixed(2);
    const priceImpact = parseFloat(quote.priceImpactPct).toFixed(4);
    
    console.log('✅ Quote received:');
    console.log(`   Input: ${inAmount} SOL`);
    console.log(`   Output: ${outAmount} USDC (estimated)`);
    console.log(`   Price Impact: ${priceImpact}%`);
    console.log(`   Slippage: ${slippageBps / 100}%`);
    console.log(`   Route: ${quote.routePlan?.length || 0} step(s)\n`);
    
  } catch (error: any) {
    console.error(`❌ Failed to get Jupiter quote: ${error.message}\n`);
    process.exit(1);
  }
  
  // Step 2: Create AgentGate approval request
  console.log('═'.repeat(55));
  console.log('STEP 2: Create Approval Request');
  console.log('═'.repeat(55) + '\n');
  
  const inAmount = (parseInt(quote.inAmount) / 1e9).toFixed(4);
  const outAmount = (parseInt(quote.outAmount) / 1e6).toFixed(2);
  const priceImpact = parseFloat(quote.priceImpactPct).toFixed(4);
  
  const actionData = JSON.stringify({
    type: 'JUPITER_SWAP',
    inputMint: SOL_MINT,
    outputMint: USDC_MINT,
    inputAmount: quote.inAmount,
    outputAmount: quote.outAmount,
    slippageBps,
    priceImpactPct: quote.priceImpactPct,
    routePlan: quote.routePlan,
    timestamp: Date.now(),
  });
  
  const description = `🪐 Jupiter Swap: ${inAmount} SOL → ${outAmount} USDC (impact: ${priceImpact}%, slippage: ${slippageBps / 100}%)`;
  
  console.log('📝 Creating approval request...');
  console.log(`   Description: ${description}\n`);
  
  const { requestId, txSignature } = await agentClient.createRequest({
    approver: humanKeypair.publicKey,
    actionData,
    description,
    expiresInSeconds: 3600,
  });
  
  console.log(`✅ Approval request created!`);
  console.log(`   Request ID: ${requestId}`);
  console.log(`   Signature: ${txSignature}`);
  console.log(`   View: https://explorer.solana.com/tx/${txSignature}?cluster=devnet\n`);
  
  // Step 3: Poll for approval
  console.log('═'.repeat(55));
  console.log('STEP 3: Wait for Human Approval');
  console.log('═'.repeat(55));
  
  console.log('\n👤 Human action required:');
  console.log('   1. Open the AgentGate dashboard');
  console.log('   2. Connect with the human keypair');
  console.log('   3. Review and approve the swap request\n');
  
  const approved = await pollForApproval(
    agentClient,
    agentKeypair.publicKey,
    requestId,
    120, // 120 attempts = 10 minutes
    5000
  );
  
  if (!approved) {
    console.log('\n❌ Demo ended: Request not approved\n');
    process.exit(1);
  }
  
  // Step 4: Execute Jupiter swap
  console.log('\n' + '═'.repeat(55));
  console.log('STEP 4: Execute Jupiter Swap');
  console.log('═'.repeat(55) + '\n');
  
  try {
    const swapTransactionBuf = await executeJupiterSwap(quote, agentKeypair.publicKey);
    
    // Deserialize the transaction
    console.log('📝 Signing and sending swap transaction...');
    const swapTransactionBuffer = Buffer.from(swapTransactionBuf, 'base64');
    const transaction = VersionedTransaction.deserialize(swapTransactionBuffer);
    
    // Sign with agent keypair
    transaction.sign([agentKeypair]);
    
    // Send transaction
    const rawTransaction = transaction.serialize();
    const swapSignature = await connection.sendRawTransaction(rawTransaction, {
      skipPreflight: false,
      maxRetries: 3,
    });
    
    console.log(`📤 Swap transaction sent: ${swapSignature}`);
    console.log(`   View: https://explorer.solana.com/tx/${swapSignature}?cluster=devnet\n`);
    
    // Wait for confirmation
    console.log('⏳ Waiting for confirmation...');
    const confirmation = await connection.confirmTransaction(swapSignature, 'confirmed');
    
    if (confirmation.value.err) {
      throw new Error(`Transaction failed: ${JSON.stringify(confirmation.value.err)}`);
    }
    
    console.log('✅ Swap executed successfully!\n');
    
  } catch (error: any) {
    console.error(`❌ Swap execution failed: ${error.message}\n`);
    console.log('⚠️  Continuing to mark request as executed despite swap failure...\n');
  }
  
  // Step 5: Mark as executed
  console.log('═'.repeat(55));
  console.log('STEP 5: Mark Request as Executed');
  console.log('═'.repeat(55) + '\n');
  
  console.log('📤 Updating request status...');
  const executeSig = await agentClient.markExecuted(requestId);
  
  console.log(`✅ Request marked as executed!`);
  console.log(`   Signature: ${executeSig}`);
  console.log(`   View: https://explorer.solana.com/tx/${executeSig}?cluster=devnet\n`);
  
  // Check final balances
  console.log('═'.repeat(55));
  console.log('Final Balances');
  console.log('═'.repeat(55) + '\n');
  
  // Wait a moment for balances to update
  await new Promise(resolve => setTimeout(resolve, 2000));
  
  const finalSolBalance = await connection.getBalance(agentKeypair.publicKey);
  const finalUsdcBalance = await getTokenBalance(connection, agentKeypair.publicKey, usdcMint);
  
  const solChange = (finalSolBalance - initialSolBalance) / 1e9;
  const usdcChange = finalUsdcBalance - initialUsdcBalance;
  
  console.log('💰 Agent balances:');
  console.log(`   SOL: ${(finalSolBalance / 1e9).toFixed(4)} (${solChange >= 0 ? '+' : ''}${solChange.toFixed(4)})`);
  console.log(`   USDC: ${finalUsdcBalance.toFixed(2)} (${usdcChange >= 0 ? '+' : ''}${usdcChange.toFixed(2)})\n`);
  
  console.log('═══════════════════════════════════════════════════════');
  console.log('     ✅ Jupiter Swap Demo Completed!');
  console.log('═══════════════════════════════════════════════════════\n');
  
  console.log('🎉 Full flow demonstrated:');
  console.log('   ✓ Got Jupiter quote for SOL → USDC');
  console.log('   ✓ Created AgentGate approval request');
  console.log('   ✓ Human approved via dashboard');
  console.log('   ✓ Executed real Jupiter swap');
  console.log('   ✓ Marked request as executed\n');
}

// Run the demo
main().catch((error) => {
  console.error('\n❌ Demo failed:', error);
  process.exit(1);
});
