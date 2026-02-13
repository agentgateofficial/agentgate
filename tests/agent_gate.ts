import * as anchor from "@coral-xyz/anchor";
import { Program } from "@coral-xyz/anchor";
import { AgentGate } from "../target/types/agent_gate";
import { expect } from "chai";
import { createHash } from "crypto";

describe("agent_gate", () => {
  const provider = anchor.AnchorProvider.env();
  anchor.setProvider(provider);
  const program = anchor.workspace.AgentGate as Program<AgentGate>;

  // Agent wallet (requester)
  const agent = anchor.web3.Keypair.generate();
  // Human wallet (approver)
  const human = anchor.web3.Keypair.generate();

  // Helper: derive PDA
  const getRequestPda = (requester: anchor.web3.PublicKey, requestId: bigint) => {
    const requestIdBuffer = Buffer.alloc(8);
    requestIdBuffer.writeBigUInt64LE(requestId);
    return anchor.web3.PublicKey.findProgramAddressSync(
      [Buffer.from("request"), requester.toBuffer(), requestIdBuffer],
      program.programId
    );
  };

  // Helper: hash action
  const hashAction = (data: string): number[] => {
    return Array.from(createHash("sha256").update(data).digest());
  };

  before(async () => {
    // Airdrop SOL to test wallets
    await provider.connection.requestAirdrop(agent.publicKey, 2 * anchor.web3.LAMPORTS_PER_SOL);
    await provider.connection.requestAirdrop(human.publicKey, 2 * anchor.web3.LAMPORTS_PER_SOL);
    // Wait for confirmation
    await new Promise(resolve => setTimeout(resolve, 1000));
  });

  it("Creates an approval request successfully", async () => {
    const requestId = BigInt(Date.now());
    const actionHash = hashAction("swap 1 SOL for USDC");
    const description = "Test swap request";
    const metadataUri = "";
    const expiresInSeconds = new anchor.BN(3600);

    const [requestPda] = getRequestPda(agent.publicKey, requestId);

    await program.methods
      .createRequest(
        new anchor.BN(requestId.toString()),
        actionHash,
        description,
        metadataUri,
        expiresInSeconds
      )
      .accounts({
        approvalRequest: requestPda,
        requester: agent.publicKey,
        approver: human.publicKey,
        systemProgram: anchor.web3.SystemProgram.programId,
      })
      .signers([agent])
      .rpc();

    const account = await program.account.approvalRequest.fetch(requestPda);
    expect(account.requester.toString()).to.equal(agent.publicKey.toString());
    expect(account.approver.toString()).to.equal(human.publicKey.toString());
    expect(account.description).to.equal(description);
    expect(account.status).to.have.property("pending");
    expect(account.threshold).to.equal(1);
    expect(account.approvalsCount).to.equal(0);
  });

  it("Approves a pending request", async () => {
    const requestId = BigInt(Date.now() + 1);
    const actionHash = hashAction("transfer 0.5 SOL");
    const [requestPda] = getRequestPda(agent.publicKey, requestId);

    // Create request
    await program.methods
      .createRequest(
        new anchor.BN(requestId.toString()),
        actionHash,
        "Test transfer",
        "",
        new anchor.BN(3600)
      )
      .accounts({
        approvalRequest: requestPda,
        requester: agent.publicKey,
        approver: human.publicKey,
        systemProgram: anchor.web3.SystemProgram.programId,
      })
      .signers([agent])
      .rpc();

    // Approve
    await program.methods
      .approveRequest()
      .accounts({
        approvalRequest: requestPda,
        approver: human.publicKey,
      })
      .signers([human])
      .rpc();

    const account = await program.account.approvalRequest.fetch(requestPda);
    expect(account.status).to.have.property("approved");
    expect(account.approvalsCount).to.equal(1);
  });

  it("Rejects a pending request", async () => {
    const requestId = BigInt(Date.now() + 2);
    const actionHash = hashAction("deploy contract");
    const [requestPda] = getRequestPda(agent.publicKey, requestId);

    // Create request
    await program.methods
      .createRequest(
        new anchor.BN(requestId.toString()),
        actionHash,
        "Deploy test contract",
        "",
        new anchor.BN(3600)
      )
      .accounts({
        approvalRequest: requestPda,
        requester: agent.publicKey,
        approver: human.publicKey,
        systemProgram: anchor.web3.SystemProgram.programId,
      })
      .signers([agent])
      .rpc();

    // Reject
    await program.methods
      .rejectRequest()
      .accounts({
        approvalRequest: requestPda,
        approver: human.publicKey,
      })
      .signers([human])
      .rpc();

    const account = await program.account.approvalRequest.fetch(requestPda);
    expect(account.status).to.have.property("rejected");
  });

  it("Cancels a pending request (by requester)", async () => {
    const requestId = BigInt(Date.now() + 3);
    const actionHash = hashAction("cancel test");
    const [requestPda] = getRequestPda(agent.publicKey, requestId);

    // Create request
    await program.methods
      .createRequest(
        new anchor.BN(requestId.toString()),
        actionHash,
        "Cancel test",
        "",
        new anchor.BN(3600)
      )
      .accounts({
        approvalRequest: requestPda,
        requester: agent.publicKey,
        approver: human.publicKey,
        systemProgram: anchor.web3.SystemProgram.programId,
      })
      .signers([agent])
      .rpc();

    // Cancel
    await program.methods
      .cancelRequest()
      .accounts({
        approvalRequest: requestPda,
        requester: agent.publicKey,
      })
      .signers([agent])
      .rpc();

    const account = await program.account.approvalRequest.fetch(requestPda);
    expect(account.status).to.have.property("cancelled");
  });

  it("Marks an approved request as executed", async () => {
    const requestId = BigInt(Date.now() + 4);
    const actionHash = hashAction("execute test");
    const [requestPda] = getRequestPda(agent.publicKey, requestId);

    // Create request
    await program.methods
      .createRequest(
        new anchor.BN(requestId.toString()),
        actionHash,
        "Execute test",
        "",
        new anchor.BN(3600)
      )
      .accounts({
        approvalRequest: requestPda,
        requester: agent.publicKey,
        approver: human.publicKey,
        systemProgram: anchor.web3.SystemProgram.programId,
      })
      .signers([agent])
      .rpc();

    // Approve
    await program.methods
      .approveRequest()
      .accounts({
        approvalRequest: requestPda,
        approver: human.publicKey,
      })
      .signers([human])
      .rpc();

    // Mark executed
    await program.methods
      .markExecuted()
      .accounts({
        approvalRequest: requestPda,
        requester: agent.publicKey,
      })
      .signers([agent])
      .rpc();

    const account = await program.account.approvalRequest.fetch(requestPda);
    expect(account.status).to.have.property("executed");
  });

  it("Fails when non-approver tries to approve", async () => {
    const requestId = BigInt(Date.now() + 5);
    const actionHash = hashAction("unauthorized test");
    const [requestPda] = getRequestPda(agent.publicKey, requestId);
    const wrongApprover = anchor.web3.Keypair.generate();

    await provider.connection.requestAirdrop(wrongApprover.publicKey, 1 * anchor.web3.LAMPORTS_PER_SOL);
    await new Promise(resolve => setTimeout(resolve, 1000));

    // Create request
    await program.methods
      .createRequest(
        new anchor.BN(requestId.toString()),
        actionHash,
        "Unauthorized test",
        "",
        new anchor.BN(3600)
      )
      .accounts({
        approvalRequest: requestPda,
        requester: agent.publicKey,
        approver: human.publicKey,
        systemProgram: anchor.web3.SystemProgram.programId,
      })
      .signers([agent])
      .rpc();

    // Try to approve with wrong wallet
    try {
      await program.methods
        .approveRequest()
        .accounts({
          approvalRequest: requestPda,
          approver: wrongApprover.publicKey,
        })
        .signers([wrongApprover])
        .rpc();
      expect.fail("Should have thrown error");
    } catch (err: any) {
      expect(err.toString()).to.include("UnauthorizedApprover");
    }
  });

  it("Fails when trying to approve non-pending request", async () => {
    const requestId = BigInt(Date.now() + 6);
    const actionHash = hashAction("double approve test");
    const [requestPda] = getRequestPda(agent.publicKey, requestId);

    // Create and approve
    await program.methods
      .createRequest(
        new anchor.BN(requestId.toString()),
        actionHash,
        "Double approve test",
        "",
        new anchor.BN(3600)
      )
      .accounts({
        approvalRequest: requestPda,
        requester: agent.publicKey,
        approver: human.publicKey,
        systemProgram: anchor.web3.SystemProgram.programId,
      })
      .signers([agent])
      .rpc();

    await program.methods
      .approveRequest()
      .accounts({
        approvalRequest: requestPda,
        approver: human.publicKey,
      })
      .signers([human])
      .rpc();

    // Try to approve again
    try {
      await program.methods
        .approveRequest()
        .accounts({
          approvalRequest: requestPda,
          approver: human.publicKey,
        })
        .signers([human])
        .rpc();
      expect.fail("Should have thrown error");
    } catch (err: any) {
      expect(err.toString()).to.include("RequestNotPending");
    }
  });

  it("Fails on self-approval", async () => {
    const requestId = BigInt(Date.now() + 7);
    const actionHash = hashAction("self approval test");
    const [requestPda] = getRequestPda(agent.publicKey, requestId);

    try {
      await program.methods
        .createRequest(
          new anchor.BN(requestId.toString()),
          actionHash,
          "Self approval test",
          "",
          new anchor.BN(3600)
        )
        .accounts({
          approvalRequest: requestPda,
          requester: agent.publicKey,
          approver: agent.publicKey, // Same as requester
          systemProgram: anchor.web3.SystemProgram.programId,
        })
        .signers([agent])
        .rpc();
      expect.fail("Should have thrown error");
    } catch (err: any) {
      expect(err.toString()).to.include("SelfApprovalNotAllowed");
    }
  });

  it("Fails when description is too long", async () => {
    const requestId = BigInt(Date.now() + 8);
    const actionHash = hashAction("long description test");
    const [requestPda] = getRequestPda(agent.publicKey, requestId);
    const longDescription = "a".repeat(281); // 281 chars

    try {
      await program.methods
        .createRequest(
          new anchor.BN(requestId.toString()),
          actionHash,
          longDescription,
          "",
          new anchor.BN(3600)
        )
        .accounts({
          approvalRequest: requestPda,
          requester: agent.publicKey,
          approver: human.publicKey,
          systemProgram: anchor.web3.SystemProgram.programId,
        })
        .signers([agent])
        .rpc();
      expect.fail("Should have thrown error");
    } catch (err: any) {
      expect(err.toString()).to.include("DescriptionTooLong");
    }
  });

  it("Fails when marking non-approved request as executed", async () => {
    const requestId = BigInt(Date.now() + 9);
    const actionHash = hashAction("mark executed test");
    const [requestPda] = getRequestPda(agent.publicKey, requestId);

    // Create request (but don't approve)
    await program.methods
      .createRequest(
        new anchor.BN(requestId.toString()),
        actionHash,
        "Mark executed test",
        "",
        new anchor.BN(3600)
      )
      .accounts({
        approvalRequest: requestPda,
        requester: agent.publicKey,
        approver: human.publicKey,
        systemProgram: anchor.web3.SystemProgram.programId,
      })
      .signers([agent])
      .rpc();

    // Try to mark as executed without approval
    try {
      await program.methods
        .markExecuted()
        .accounts({
          approvalRequest: requestPda,
          requester: agent.publicKey,
        })
        .signers([agent])
        .rpc();
      expect.fail("Should have thrown error");
    } catch (err: any) {
      expect(err.toString()).to.include("RequestNotApproved");
    }
  });
});
