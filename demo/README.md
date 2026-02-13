# AgentGate Demo

Demonstrates the core AgentGate approval flow on Solana devnet.

## Simplified Demo (No Jupiter)

The `simplified-demo.ts` script demonstrates the complete approval workflow:

1. **Agent creates request** - AI agent submits an approval request on-chain
2. **Human reviews** - Human sees request in dashboard and approves/rejects
3. **Agent executes** - Once approved, agent marks the request as executed

### Setup

1. **Generate keypairs** (if not already present):
   ```bash
   solana-keygen new -o ../keys/agent.json
   solana-keygen new -o ../keys/human.json
   ```

2. **Fund the agent wallet** (for transaction fees):
   ```bash
   solana airdrop 1 $(solana-keygen pubkey ../keys/agent.json) --url devnet
   ```

3. **Install dependencies**:
   ```bash
   npm install
   ```

### Run the Demo

```bash
npm run demo
```

or explicitly:

```bash
npm run demo:devnet
```

### What to Expect

The script will:

1. Load agent and human keypairs from `../keys/`
2. Create an approval request on devnet
3. Print the explorer link to view the transaction
4. **Poll every 5 seconds** waiting for approval
5. Prompt you to open the dashboard and approve
6. Once approved, mark the request as executed
7. Display final status summary

### Manual Approval

While the script is polling, you need to:

1. Open the AgentGate dashboard (localhost or deployed)
2. Connect your wallet using the **human keypair**
3. Review the pending request
4. Click "Approve"

The script will detect the approval and complete the flow.

### Environment Variables

- `NETWORK=devnet` (default) or `mainnet-beta`

---

## Full Jupiter Demo (Coming Soon)

The `jupiter-swap-demo.ts` will integrate actual Jupiter swaps with AgentGate approval flow.
