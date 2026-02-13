# 🚀 AgentGate

**Human-in-the-loop approval system for AI agents on Solana**

[![Live Dashboard](https://img.shields.io/badge/Dashboard-Live-success)](https://app-gamma-six-21.vercel.app)
[![Solana](https://img.shields.io/badge/Solana-Devnet-blueviolet)](https://explorer.solana.com/address/3kMND9Qd9oFWZQATFrc3bhKzoBr6HCCHjGEFwQqCvNFt?cluster=devnet)

---

## 🎯 Problem

AI agents are increasingly being given access to blockchain operations—swaps, transfers, NFT purchases, and more. But there's a critical gap: **no reliable way for humans to review and approve sensitive actions before they execute on-chain.**

Current solutions are either:
- ❌ Fully automated (risky, no oversight)
- ❌ Off-chain only (no verifiable audit trail)
- ❌ Too complex for developers to integrate

## 💡 Solution

**AgentGate** is a lightweight, on-chain approval system that lets AI agents request permission for sensitive actions while giving humans a simple dashboard to review and approve them—all recorded immutably on Solana.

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
   │  │   ID: 3kMND9Qd9oF...qCvNFt     │  │
   │  │                                │  │
   │  │  • ApprovalRequest accounts   │  │
   │  │  • Status: Pending/Approved   │  │
   │  │  • Action hash verification   │  │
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

- **Live URL**: [https://app-gamma-six-21.vercel.app](https://app-gamma-six-21.vercel.app)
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

Or visit the **live dashboard**: [https://app-gamma-six-21.vercel.app](https://app-gamma-six-21.vercel.app)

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
   - Visit [https://app-gamma-six-21.vercel.app](https://app-gamma-six-21.vercel.app)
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

- **Live Dashboard**: [https://app-gamma-six-21.vercel.app](https://app-gamma-six-21.vercel.app)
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

Built by [@agentgateofficial](https://github.com/agentgateofficial) for the Colosseum hackathon.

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
