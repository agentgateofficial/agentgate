import { PublicKey } from '@solana/web3.js';
import { createHash } from 'crypto';
import BN from 'bn.js';
import { ApprovalRequest, ApprovalRequestAccount, RequestStatus } from './types';

/**
 * Program ID — updated after deployment
 * The client constructor also accepts a custom programId for flexibility.
 */
export const AGENTGATE_PROGRAM_ID = new PublicKey(
  '3kMND9Qd9oFWZQATFrc3bhKzoBr6HCCHjGEFwQqCvNFt' // Will be updated after deployment
);

/**
 * SHA-256 hash of action data, returns 32-byte array
 */
export function hashAction(data: string | Buffer): number[] {
  const buffer = typeof data === 'string' ? Buffer.from(data) : data;
  return Array.from(createHash('sha256').update(buffer).digest());
}

/**
 * SHA-256 hash as hex string (for display)
 */
export function hashActionHex(data: string | Buffer): string {
  const buffer = typeof data === 'string' ? Buffer.from(data) : data;
  return createHash('sha256').update(buffer).digest('hex');
}

/**
 * Derive the PDA for an approval request
 */
export function getRequestPda(
  requester: PublicKey,
  requestId: bigint,
  programId: PublicKey = AGENTGATE_PROGRAM_ID
): [PublicKey, number] {
  const requestIdBuffer = Buffer.alloc(8);
  requestIdBuffer.writeBigUInt64LE(requestId);
  return PublicKey.findProgramAddressSync(
    [Buffer.from('request'), requester.toBuffer(), requestIdBuffer],
    programId
  );
}

/**
 * Generate a unique request ID based on timestamp + random
 */
export function generateRequestId(): bigint {
  const timestamp = BigInt(Date.now());
  const random = BigInt(Math.floor(Math.random() * 1000000));
  return timestamp * 1000000n + random;
}

/**
 * Convert raw on-chain account data to display-friendly format
 */
export function formatRequestForDisplay(
  address: PublicKey,
  account: ApprovalRequestAccount
): ApprovalRequest {
  const now = Date.now() / 1000;
  const expiresAtSeconds = account.expiresAt.toNumber();
  const expired =
    expiresAtSeconds > 0 && now > expiresAtSeconds;

  // Map the Anchor enum to our string enum
  let status: RequestStatus;
  if (account.status.hasOwnProperty('pending')) status = RequestStatus.Pending;
  else if (account.status.hasOwnProperty('approved')) status = RequestStatus.Approved;
  else if (account.status.hasOwnProperty('rejected')) status = RequestStatus.Rejected;
  else if (account.status.hasOwnProperty('cancelled')) status = RequestStatus.Cancelled;
  else if (account.status.hasOwnProperty('executed')) status = RequestStatus.Executed;
  else if (account.status.hasOwnProperty('expired')) status = RequestStatus.Expired;
  else status = RequestStatus.Pending; // fallback

  // If on-chain status is still Pending but it's expired, show as Expired
  if (status === RequestStatus.Pending && expired) {
    status = RequestStatus.Expired;
  }

  return {
    address,
    requester: account.requester,
    approver: account.approver,
    actionHash: Buffer.from(account.actionHash).toString('hex'),
    description: account.description,
    status,
    createdAt: new Date(account.createdAt.toNumber() * 1000),
    updatedAt: new Date(account.updatedAt.toNumber() * 1000),
    expiresAt: expiresAtSeconds > 0 ? new Date(expiresAtSeconds * 1000) : null,
    requestId: account.requestId.toString(),
    metadataUri: account.metadataUri || null,
    isExpired: expired,
  };
}

/**
 * Check if a request is expired based on current time
 */
export function isExpired(expiresAt: BN | number): boolean {
  const expiresAtNum = typeof expiresAt === 'number' ? expiresAt : expiresAt.toNumber();
  if (expiresAtNum === 0) return false;
  return Date.now() / 1000 > expiresAtNum;
}
