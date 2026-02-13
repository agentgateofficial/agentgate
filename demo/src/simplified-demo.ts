/**
 * AgentGate Simplified Demo
 * 
 * Demonstrates the core approval flow without Jupiter integration:
 * 1. Agent creates an approval request on devnet
 * 2. Polls and waits for human approval via dashboard
 * 3. Marks request as executed once approved
 */

import { Connection, Keypair, PublicKey, clusterApiUrl } from '@solana/web3.js';
import { AgentGateClient } from 'agentgate-sdk';
import { RequestStatus } from 'agentgate-sdk';
import * as fs from 'fs';
import * as path from 'path';

// Configuration
const NETWORK = process.env.NETWORK || 'devnet';
const RPC_URL = NETWORK === 'devnet' 
  ? clusterApiUrl('devnet')
  : 'https://api.mainnet-beta.solana.com';

const PROGRAM_ID = new PublicKey('3kMND9Qd9oFWZQATFrc3bhKzoBr6HCCHjGEFwQqCvNFt');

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

async function main() {
  console.log('═══════════════════════════════════════════════════════');
  console.log('     🚀 AgentGate Simplified Demo - Devnet');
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
  
  // Check balances
  console.log('💰 Checking balances...');
  const agentBalance = await connection.getBalance(agentKeypair.publicKey);
  const humanBalance = await connection.getBalance(humanKeypair.publicKey);
  
  console.log(`   Agent: ${(agentBalance / 1e9).toFixed(4)} SOL`);
  console.log(`   Human: ${(humanBalance / 1e9).toFixed(4)} SOL\n`);
  
  if (agentBalance < 0.01e9) {
    console.log('❌ Agent wallet needs SOL for transactions');
    console.log(`   Run: solana airdrop 1 ${agentKeypair.publicKey.toBase58()} --url devnet\n`);
    process.exit(1);
  }
  
  // Initialize AgentGate client (agent perspective)
  console.log('🤖 Initializing AgentGate client (agent)...');
  const agentWallet = createWalletAdapter(agentKeypair);
  const agentClient = new AgentGateClient({
    connection,
    programId: PROGRAM_ID,
    wallet: agentWallet,
  });
  
  // Step 1: Create approval request
  console.log('\n' + '═'.repeat(55));
  console.log('STEP 1: Agent Creates Approval Request');
  console.log('═'.repeat(55) + '\n');
  
  const actionData = JSON.stringify({
    type: 'SWAP',
    inputMint: 'SOL',
    outputMint: 'USDC',
    amount: 0.1,
    slippage: 0.5,
    timestamp: Date.now(),
  });
  
  console.log('📝 Action details:');
  console.log(actionData);
  console.log();
  
  const createParams = {
    approver: humanKeypair.publicKey,
    actionData,
    description: '🔄 Demo: Swap 0.1 SOL → USDC (simulated)',
    expiresInSeconds: 3600, // 1 hour
  };
  
  console.log('📤 Submitting request to blockchain...');
  const { requestId, txSignature } = await agentClient.createRequest(createParams);
  
  console.log(`✅ Request created!`);
  console.log(`   Request ID: ${requestId}`);
  console.log(`   Signature: ${txSignature}`);
  console.log(`   View on explorer: https://explorer.solana.com/tx/${txSignature}?cluster=devnet\n`);
  
  // Step 2: Poll for approval
  console.log('═'.repeat(55));
  console.log('STEP 2: Waiting for Human Approval');
  console.log('═'.repeat(55));
  
  console.log('\n👤 Human action required:');
  console.log('   1. Open the AgentGate dashboard');
  console.log('   2. Connect your wallet with the human keypair');
  console.log('   3. Review and approve the pending request\n');
  
  const approved = await pollForApproval(
    agentClient,
    agentKeypair.publicKey,
    requestId,
    60, // 60 attempts
    5000 // 5 seconds
  );
  
  if (!approved) {
    console.log('\n❌ Demo ended: Request not approved\n');
    process.exit(1);
  }
  
  // Step 3: Mark as executed
  console.log('\n' + '═'.repeat(55));
  console.log('STEP 3: Mark Request as Executed');
  console.log('═'.repeat(55) + '\n');
  
  console.log('🔄 In a real scenario, the agent would now:');
  console.log('   • Execute the approved action (e.g., Jupiter swap)');
  console.log('   • Update the request status to Executed\n');
  
  console.log('📤 Marking request as executed...');
  const executeSig = await agentClient.markExecuted(requestId);
  
  console.log(`✅ Request marked as executed!`);
  console.log(`   Signature: ${executeSig}`);
  console.log(`   View on explorer: https://explorer.solana.com/tx/${executeSig}?cluster=devnet\n`);
  
  // Final status check
  console.log('═'.repeat(55));
  console.log('Final Status Check');
  console.log('═'.repeat(55) + '\n');
  
  const finalRequest = await agentClient.getRequest(agentKeypair.publicKey, requestId);
  
  console.log('📊 Request Summary:');
  console.log(`   ID: ${finalRequest.requestId}`);
  console.log(`   Status: ${finalRequest.status}`);
  console.log(`   Description: ${finalRequest.description}`);
  console.log(`   Requester: ${finalRequest.requester.toBase58()}`);
  console.log(`   Approver: ${finalRequest.approver.toBase58()}`);
  console.log(`   Created: ${finalRequest.createdAt.toISOString()}`);
  console.log(`   Updated: ${finalRequest.updatedAt.toISOString()}\n`);
  
  console.log('═══════════════════════════════════════════════════════');
  console.log('     ✅ Demo Completed Successfully!');
  console.log('═══════════════════════════════════════════════════════\n');
  
  console.log('🎉 Core approval flow demonstrated:');
  console.log('   ✓ Agent created approval request');
  console.log('   ✓ Human approved via dashboard');
  console.log('   ✓ Request marked as executed\n');
}

// Run the demo
main().catch((error) => {
  console.error('\n❌ Demo failed:', error);
  process.exit(1);
});
