import { PublicKey } from '@solana/web3.js';
import BN from 'bn.js';

/**
 * Status of an approval request (mirrors on-chain enum)
 */
export enum RequestStatus {
  Pending = 'Pending',
  Approved = 'Approved',
  Rejected = 'Rejected',
  Cancelled = 'Cancelled',
  Executed = 'Executed',
  Expired = 'Expired',
}

/**
 * On-chain ApprovalRequest account data (deserialized)
 */
export interface ApprovalRequestAccount {
  requester: PublicKey;
  approver: PublicKey;
  actionHash: number[];  // 32-byte array
  description: string;
  status: RequestStatus;
  createdAt: BN;
  updatedAt: BN;
  expiresAt: BN;
  requestId: BN;
  metadataUri: string;
  threshold: number;
  approvalsCount: number;
  bump: number;
}

/**
 * Parsed and display-friendly approval request
 */
export interface ApprovalRequest {
  /** PDA address of this request */
  address: PublicKey;
  /** Requester (agent) wallet */
  requester: PublicKey;
  /** Approver (human) wallet */
  approver: PublicKey;
  /** SHA-256 hash of the action (hex string) */
  actionHash: string;
  /** Human-readable description */
  description: string;
  /** Current status */
  status: RequestStatus;
  /** Created timestamp (Date) */
  createdAt: Date;
  /** Updated timestamp (Date) */
  updatedAt: Date;
  /** Expiry timestamp (Date, null if no expiry) */
  expiresAt: Date | null;
  /** Request ID */
  requestId: string;
  /** Optional metadata URI */
  metadataUri: string | null;
  /** Whether this request has expired */
  isExpired: boolean;
}

/**
 * Parameters for creating a new approval request
 */
export interface CreateRequestParams {
  /** Public key of the designated approver (human wallet) */
  approver: PublicKey;
  /** The action details to hash (will be SHA-256 hashed) */
  actionData: string | Buffer;
  /** Human-readable description of the action (max 280 chars) */
  description: string;
  /** Seconds until expiry (0 = no expiry, default: 3600) */
  expiresInSeconds?: number;
  /** Optional URI for extended metadata (max 200 chars) */
  metadataUri?: string;
  /** Optional: provide your own request ID (default: auto-generated) */
  requestId?: bigint;
}

/**
 * Configuration for the AgentGateClient
 */
export interface AgentGateConfig {
  /** Solana RPC connection */
  connection: any; // Connection type from @solana/web3.js
  /** Program ID of the deployed AgentGate program */
  programId: PublicKey;
  /** The wallet/keypair of the caller (agent for creating, human for approving) */
  wallet: any; // Wallet or Keypair
}
