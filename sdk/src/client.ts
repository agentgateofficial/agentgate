import * as anchor from '@coral-xyz/anchor';
import { PublicKey, Connection, Keypair, TransactionSignature } from '@solana/web3.js';
import BN from 'bn.js';
import {
  AgentGateConfig,
  CreateRequestParams,
  ApprovalRequest,
  RequestStatus,
} from './types';
import {
  hashAction,
  getRequestPda,
  generateRequestId,
  formatRequestForDisplay,
  AGENTGATE_PROGRAM_ID,
} from './utils';

// Import the IDL — will be copied from target/idl/agent_gate.json after building
// import idl from './idl/agent_gate.json';

export class AgentGateClient {
  private program: anchor.Program;
  private connection: Connection;
  private programId: PublicKey;

  constructor(config: AgentGateConfig) {
    this.connection = config.connection;
    this.programId = config.programId || AGENTGATE_PROGRAM_ID;

    // Create anchor provider from config
    const provider = new anchor.AnchorProvider(
      this.connection,
      config.wallet,
      { commitment: 'confirmed' }
    );
    
    // Note: IDL will be loaded once available after build
    // this.program = new anchor.Program(idl as any, this.programId, provider);
    // For now, we'll throw an error
    throw new Error('IDL not yet available - build the program first');
  }

  /**
   * Create a new approval request.
   * Called by the AGENT to request human approval.
   */
  async createRequest(params: CreateRequestParams): Promise<{
    requestId: bigint;
    requestPda: PublicKey;
    txSignature: TransactionSignature;
  }> {
    const requestId = params.requestId || generateRequestId();
    const actionHash = hashAction(params.actionData);
    const expiresInSeconds = params.expiresInSeconds ?? 3600; // Default 1 hour
    const metadataUri = params.metadataUri || '';

    // Validate
    if (params.description.length > 280) {
      throw new Error('Description must be 280 characters or less');
    }
    if (metadataUri.length > 200) {
      throw new Error('Metadata URI must be 200 characters or less');
    }

    const [requestPda] = getRequestPda(
      this.program.provider.publicKey!,
      requestId,
      this.programId
    );

    const tx = await this.program.methods
      .createRequest(
        new BN(requestId.toString()),
        actionHash,
        params.description,
        metadataUri,
        new BN(expiresInSeconds)
      )
      .accounts({
        approvalRequest: requestPda,
        requester: this.program.provider.publicKey!,
        approver: params.approver,
        systemProgram: anchor.web3.SystemProgram.programId,
      })
      .rpc();

    return {
      requestId,
      requestPda,
      txSignature: tx,
    };
  }

  /**
   * Approve a pending request.
   * Called by the HUMAN (designated approver).
   */
  async approveRequest(
    requester: PublicKey,
    requestId: bigint
  ): Promise<TransactionSignature> {
    const [requestPda] = getRequestPda(requester, requestId, this.programId);

    return this.program.methods
      .approveRequest()
      .accounts({
        approvalRequest: requestPda,
        approver: this.program.provider.publicKey!,
      })
      .rpc();
  }

  /**
   * Reject a pending request.
   * Called by the HUMAN (designated approver).
   */
  async rejectRequest(
    requester: PublicKey,
    requestId: bigint
  ): Promise<TransactionSignature> {
    const [requestPda] = getRequestPda(requester, requestId, this.programId);

    return this.program.methods
      .rejectRequest()
      .accounts({
        approvalRequest: requestPda,
        approver: this.program.provider.publicKey!,
      })
      .rpc();
  }

  /**
   * Cancel a pending request.
   * Called by the AGENT (original requester).
   */
  async cancelRequest(requestId: bigint): Promise<TransactionSignature> {
    const [requestPda] = getRequestPda(
      this.program.provider.publicKey!,
      requestId,
      this.programId
    );

    return this.program.methods
      .cancelRequest()
      .accounts({
        approvalRequest: requestPda,
        requester: this.program.provider.publicKey!,
      })
      .rpc();
  }

  /**
   * Mark an approved request as executed.
   * Called by the AGENT after performing the approved action.
   */
  async markExecuted(requestId: bigint): Promise<TransactionSignature> {
    const [requestPda] = getRequestPda(
      this.program.provider.publicKey!,
      requestId,
      this.programId
    );

    return this.program.methods
      .markExecuted()
      .accounts({
        approvalRequest: requestPda,
        requester: this.program.provider.publicKey!,
      })
      .rpc();
  }

  /**
   * Fetch a single approval request by its PDA or by requester + requestId.
   */
  async getRequest(
    requester: PublicKey,
    requestId: bigint
  ): Promise<ApprovalRequest | null> {
    const [requestPda] = getRequestPda(requester, requestId, this.programId);
    try {
      const account = await this.program.account.approvalRequest.fetch(requestPda);
      return formatRequestForDisplay(requestPda, account as any);
    } catch {
      return null;
    }
  }

  /**
   * Fetch a single approval request by PDA address directly.
   */
  async getRequestByAddress(address: PublicKey): Promise<ApprovalRequest | null> {
    try {
      const account = await this.program.account.approvalRequest.fetch(address);
      return formatRequestForDisplay(address, account as any);
    } catch {
      return null;
    }
  }

  /**
   * Fetch all approval requests for a specific approver.
   * Used by the web dashboard to show pending requests for a human.
   */
  async getRequestsForApprover(approver: PublicKey): Promise<ApprovalRequest[]> {
    const accounts = await this.program.account.approvalRequest.all([
      {
        memcmp: {
          offset: 8 + 32, // discriminator + requester
          bytes: approver.toBase58(),
        },
      },
    ]);

    return accounts.map((a) =>
      formatRequestForDisplay(a.publicKey, a.account as any)
    );
  }

  /**
   * Fetch all approval requests created by a specific requester.
   * Used by agents to check their own request statuses.
   */
  async getRequestsForRequester(requester: PublicKey): Promise<ApprovalRequest[]> {
    const accounts = await this.program.account.approvalRequest.all([
      {
        memcmp: {
          offset: 8, // discriminator
          bytes: requester.toBase58(),
        },
      },
    ]);

    return accounts.map((a) =>
      formatRequestForDisplay(a.publicKey, a.account as any)
    );
  }

  /**
   * Poll for approval status with configurable interval.
   * Resolves when the request is no longer Pending.
   */
  async waitForResolution(
    requester: PublicKey,
    requestId: bigint,
    options?: {
      pollIntervalMs?: number;
      timeoutMs?: number;
      onPoll?: (request: ApprovalRequest) => void;
    }
  ): Promise<ApprovalRequest> {
    const pollInterval = options?.pollIntervalMs || 3000;
    const timeout = options?.timeoutMs || 3600000; // 1 hour default
    const startTime = Date.now();

    while (true) {
      const request = await this.getRequest(requester, requestId);

      if (!request) {
        throw new Error('Request not found');
      }

      if (options?.onPoll) {
        options.onPoll(request);
      }

      if (request.status !== RequestStatus.Pending) {
        return request;
      }

      if (request.isExpired) {
        return { ...request, status: RequestStatus.Expired };
      }

      if (Date.now() - startTime > timeout) {
        throw new Error('Timeout waiting for approval');
      }

      await new Promise((resolve) => setTimeout(resolve, pollInterval));
    }
  }

  /**
   * Get the program ID
   */
  getProgramId(): PublicKey {
    return this.programId;
  }
}
