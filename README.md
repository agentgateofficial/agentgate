# ⛩️ AgentGate

**The human verification layer for AI agents.**

Lightweight. Composable. Verifiable. Powered by Solana.

[![Live Dashboard](https://img.shields.io/badge/Dashboard-Live-success)](https://agentgate-official.vercel.app)
[![Solana](https://img.shields.io/badge/Solana-Devnet-blueviolet)](https://explorer.solana.com/address/3kMND9Qd9oFWZQATFrc3bhKzoBr6HCCHjGEFwQqCvNFt?cluster=devnet)

---

## 🎯 Problem

AI agents are increasingly being given unrestricted access to high-stakes environments — executing financial transactions, managing critical infrastructure, processing sensitive data, and making decisions that affect real-world outcomes. But there's a critical gap: no lightweight, composable, globally accessible way for a qualified human to verify and approve a sensitive action before execution — with cryptographic proof that it happened.

Current solutions are either:
- ❌ Fully automated (risky, no human oversight)
- ❌ Off-chain & siloed (no publicly verifiable, tamperproof audit trail)
- ❌ Too complex for non-developers to integrate
- ❌ Domain specific (not composable across industries or use cases)

## 💡 Solution

AgentGate is a lightweight, on-chain verification layer that lets AI agents request verified human sign-off before executing sensitive actions. From DeFi trades to customs payments to medical authorizations, humans can review and approve AI actions via a simple dashboard or a few lines of integrated code. Every approval is recorded immutably on Solana, creating a cryptographic audit trail that proves a qualified human reviewed and signed off.

AgentGate exists not to slow agents down — but to unlock actions too sensitive to execute without verifiable humans in the loop.

### Key Features
✅ **On-chain audit trail** – Every request and approval is recorded on Solana  
✅ **Simple integration** – TypeScript SDK with ~10 lines of code  
✅ **Real-time polling** – Agents detect approvals instantly  
✅ **Extensible** – Works for any action type (swaps, transfers, purchases, etc.)  
✅ **Production-ready** – Deployed program, live dashboard, tested SDK

---

## 🏗️ Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                        AGENTGATE                            │
└─────────────────────────────────────────────────────────────┘

   ┌──────────────┐          ┌──────────────┐
   │  AI Agent    │          │    Human     │
   │   (DApp)     │          │  (Dashboard) │
   └──────┬───────┘          └──────┬───────┘
          │                         │
          │ 1. createRequest()      │ 3. approve()
          ├────────────────────────►│
          │                         │
          ▼                         ▼
   ┌──────────────────────────────────────┐
   │     Solana Blockchain (Devnet)       │
   │  ┌────────────────────────────────┐  │
   │  │   AgentGate Program (Anchor)   │  │
   │  │   ID: 3kMND9Qd9oF...qCvNFt    │  │
   │  │                                │  │
   │  │  • ApprovalRequest accounts    │  │
   │  │  • Status: Pending/Approved    │  │
   │  │  • Action hash verification    │  │
   │  └────────────────────────────────┘  │
   └──────────────────────────────────────┘
          │                         │
          │ 2. poll status          │ 4. status: Approved
          └─────────────────────────┘
          │
          ▼
   5. Execute action with confidence
```

---

## 🔮 Use Cases

### 💱 DeFi
AI trading agent requests approval before executing a Jupiter swap (SOL → USDC). Human reviews quote details — slippage, amount, route — and approves. Agent executes the swap with cryptographic proof of human authorization.

### 🚢 Cross-Border Logistics
AI freight agent requests approval before executing a customs payment or releasing a bill of lading. Human reviews shipment documents and approves — enabling platforms like CargoBill to add verified human oversight to automated logistics payments.

### 🏦 Treasury Management
AI agent managing organizational funds needs multi-stakeholder approval before large transfers. Composable with Squads Protocol multisig for complex organizational approval flows (e.g., CFO + compliance must both approve transfers over $50k).

### 🏥 Healthcare Compliance
AI agent processing insurance claims or managing prescription workflows needs qualified human sign-off before releasing payments or authorizing changes. AgentGate provides a verifiable audit trail with selective disclosure ensuring patient data is only visible to authorized parties.

### 📡 Decentralized Infrastructure (DePIN)
AI agents managing Helium hotspot deployments or IoT device provisioning need human approval before committing to hardware purchases or modifying network coverage — ensuring irreversible physical infrastructure changes receive verified human oversight.

---

## 🔭 Vision & Extensibility

AgentGate is a **general-purpose verification primitive** — it works for any action, on-chain or off-chain, that needs verifiable human sign-off.

- **Reclaim Protocol / zkTLS Integration** — Future support for attaching cryptographic proofs of off-chain data (invoices, shipping docs, KYC, medical credentials) to approval requests, so approvers review verifiable information, not just descriptions. This enables encrypted approval payloads where only a cryptographic proof is stored on-chain while sensitive details (invoices, medical records, identity mappings) remain encrypted off-chain, visible only to authorized parties.

- **Selective Disclosure & Privacy** — Different stakeholders can see different approval details. Critical for healthcare (HIPAA), logistics (multi-party shipments), and enterprise compliance.

- **Squads Protocol Composability** — Multi-approver organizational flows out of the box. CFO + compliance officer must both approve. Board votes on large expenditures. Configurable approval thresholds.

- **Web2 + Web3 Agnostic** — The same verification pattern works for DeFi swaps, logistics payments, medical authorizations, infrastructure changes, API calls, or any programmatic action. Email-based wallets via Privy or similar providers allow fully Web2 users to participate without crypto experience.

---

## 📦 Components

### 1. **Anchor Program** (`programs/agentgate/`)
Solana smart contract that manages approval requests on-chain.

- **Deployed Program ID**: `3kMND9Qd9oFWZQATFrc3bhKzoBr6HCCHjGEFwQqCvNFt`
- **Network**: Solana Devnet
- **Language**: Rust (Anchor Framework)

### 2. **TypeScript SDK** (`sdk/`)
Client library for creating and managing approval requests.

```typescript
import { AgentGateClient } from '@agentgate/sdk';

const client = new AgentGateClient(connection, agentKeypair);
const requestId = await client.createRequest({
  humanPubkey,
  action: { type: 'SWAP', amount: 0.1 },
  description: 'Swap 0.1 SOL to USDC'
});

// Poll for approval
const request = await client.getRequest(requestId);
if (request.status === 'Approved') {
  // Execute the action
}
```

### 3. **Dashboard** (`app/`)
Next.js web app for humans to review and approve requests.

- **Live URL**: [https://agentgate-official.vercel.app](https://agentgate-official.vercel.app)
- **Features**: Wallet connection, pending requests, approve/reject actions

### 4. **Demo** (`demo/`)
Simplified end-to-end demo showcasing the full approval flow.

---

## 🛠️ Tech Stack

| Component | Technology |
|-----------|-----------|
| Smart Contract | Rust, Anchor Framework 0.30.0 |
| SDK | TypeScript, @solana/web3.js, @coral-xyz/anchor |
| Dashboard | Next.js 14, React 18, TailwindCSS |
| Wallet | Solana Wallet Adapter |
| Network | Solana Devnet |
| Deployment | Vercel (Dashboard) |

---

## 🚀 Getting Started

### Prerequisites
```bash
# Install dependencies
node >= 18.0.0
npm or yarn
solana-cli >= 1.18.0
anchor-cli >= 0.30.0
```

### 1. Clone the Repository
```bash
git clone https://github.com/agentgateofficial/agentgate.git
cd agentgate
npm install
```

### 2. Set Up Solana Environment
```bash
# Set to devnet
solana config set --url devnet

# Generate or use existing keypair
solana-keygen new --outfile ~/.config/solana/id.json

# Airdrop devnet SOL
solana airdrop 2
```

### 3. Build the SDK
```bash
cd sdk
npm install
npm run build
npm test  # Run 10 test cases
```

### 4. Run the Dashboard Locally
```bash
cd app
npm install
npm run dev  # Opens at http://localhost:3000
```

Or visit the **live dashboard**: [https://agentgate-official.vercel.app](https://agentgate-official.vercel.app)

### 5. Run the Demo
```bash
cd demo
npm install

# Generate demo keypairs (agent + human)
npm run generate-keys

# Fund the keypairs
solana airdrop 1 <agent-pubkey> --url devnet
solana airdrop 1 <human-pubkey> --url devnet

# Run the demo
npm run demo
```

**Demo Flow:**
1. Agent creates an approval request on-chain
2. Script outputs the request ID and transaction signature
3. Open the dashboard and connect with the human keypair
4. Approve the request in the UI
5. Demo script detects approval and completes

---

## 📋 Demo Instructions

Want to see AgentGate in action? Follow these steps:

1. **Fund Demo Keypairs** (already done if you followed setup)
   ```bash
   cd demo
   cat keys/agent.json  # Agent public key
   cat keys/human.json  # Human public key
   ```

2. **Run the Demo Script**
   ```bash
   npm run demo
   ```

3. **Open Dashboard**
   - Visit [https://agentgate-official.vercel.app](https://agentgate-official.vercel.app)
   - Click "Connect Wallet"
   - Import the human keypair (`demo/keys/human.json`)

4. **Approve the Request**
   - You'll see a pending request from the agent
   - Review the action details (e.g., "Swap 0.1 SOL to USDC")
   - Click "Approve"

5. **Watch the Demo Complete**
   - The script will detect your approval automatically
   - Success message: `✅ Demo Completed Successfully!`

---

## 🔗 Links

- **Live Dashboard**: [https://agentgate-official.vercel.app](https://agentgate-official.vercel.app)
- **Program on Explorer**: [View on Solana Explorer](https://explorer.solana.com/address/3kMND9Qd9oFWZQATFrc3bhKzoBr6HCCHjGEFwQqCvNFt?cluster=devnet)
- **GitHub Repository**: [https://github.com/agentgateofficial/agentgate](https://github.com/agentgateofficial/agentgate)

---

## 📊 Project Status

| Phase | Status | Description |
|-------|--------|-------------|
| Phase 1 | ✅ Complete | Anchor program deployed to devnet |
| Phase 2 | ✅ Complete | SDK built and tested (10/10 tests passing) |
| Phase 3 | ✅ Complete | Dashboard deployed to Vercel |
| Phase 4 | ✅ Complete | Demo script tested end-to-end |

---

## 👥 Team

Built by [@agentgateofficial](https://github.com/agentgateofficial) for the Colosseum Agent Hackathon.

---

## 📝 License

MIT License - see [LICENSE](LICENSE) for details.

---

## 🙏 Acknowledgments

- **Solana Foundation** for the incredible developer experience
- **Anchor Framework** for making Solana development accessible
- **Colosseum** for organizing this hackathon
- The Solana community for ongoing support and resources

---

**Built with ❤️ on Solana**
