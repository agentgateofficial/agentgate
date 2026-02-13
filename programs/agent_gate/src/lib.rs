use anchor_lang::prelude::*;

declare_id!("3kMND9Qd9oFWZQATFrc3bhKzoBr6HCCHjGEFwQqCvNFt");

// --- State ---

#[account]
#[derive(InitSpace)]
pub struct ApprovalRequest {
    /// The wallet that created this request (agent)
    pub requester: Pubkey,
    /// The wallet that must approve/reject (human)
    pub approver: Pubkey,
    /// SHA-256 hash of the action details
    pub action_hash: [u8; 32],
    /// Human-readable description (max 280 chars)
    #[max_len(280)]
    pub description: String,
    /// Current status
    pub status: RequestStatus,
    /// Unix timestamp when created
    pub created_at: i64,
    /// Unix timestamp when last updated
    pub updated_at: i64,
    /// Unix timestamp when this expires (0 = never)
    pub expires_at: i64,
    /// Unique request ID (client-generated u64)
    pub request_id: u64,
    /// Optional URI for extended metadata (max 200 chars)
    #[max_len(200)]
    pub metadata_uri: String,
    /// Number of approvals required (1 for v1, future: M-of-N)
    pub threshold: u8,
    /// Number of approvals received so far
    pub approvals_count: u8,
    /// PDA bump
    pub bump: u8,
    /// Reserved for future fields (multi-approver list, etc.)
    pub _reserved: [u8; 64],
}

#[derive(AnchorSerialize, AnchorDeserialize, Clone, Copy, PartialEq, Eq, Debug, InitSpace)]
pub enum RequestStatus {
    Pending,    // 0 - Awaiting approval
    Approved,   // 1 - Approved by designated approver
    Rejected,   // 2 - Rejected by designated approver
    Cancelled,  // 3 - Cancelled by the requester
    Executed,   // 4 - Approved action was executed by requester
    Expired,    // 5 - Request expired before approval
}

// --- Events ---

#[event]
pub struct RequestCreated {
    pub request_id: u64,
    pub requester: Pubkey,
    pub approver: Pubkey,
    pub action_hash: [u8; 32],
    pub expires_at: i64,
}

#[event]
pub struct RequestApproved {
    pub request_id: u64,
    pub requester: Pubkey,
    pub approver: Pubkey,
}

#[event]
pub struct RequestRejected {
    pub request_id: u64,
    pub requester: Pubkey,
    pub approver: Pubkey,
}

#[event]
pub struct RequestCancelled {
    pub request_id: u64,
    pub requester: Pubkey,
}

#[event]
pub struct RequestExecuted {
    pub request_id: u64,
    pub requester: Pubkey,
    pub action_hash: [u8; 32],
}

// --- Errors ---

#[error_code]
pub enum AgentGateError {
    #[msg("Description exceeds 280 characters")]
    DescriptionTooLong,
    #[msg("Metadata URI exceeds 200 characters")]
    MetadataUriTooLong,
    #[msg("Invalid expiry duration")]
    InvalidExpiry,
    #[msg("Cannot approve your own request")]
    SelfApprovalNotAllowed,
    #[msg("Only the designated approver can approve/reject")]
    UnauthorizedApprover,
    #[msg("Only the requester can cancel/mark executed")]
    UnauthorizedRequester,
    #[msg("Request is not in Pending status")]
    RequestNotPending,
    #[msg("Request is not in Approved status")]
    RequestNotApproved,
    #[msg("Request has expired")]
    RequestExpired,
}

// --- Instructions (Accounts structs) ---

#[derive(Accounts)]
#[instruction(request_id: u64, action_hash: [u8; 32], description: String, metadata_uri: String, expires_in_seconds: i64)]
pub struct CreateRequest<'info> {
    #[account(
        init,
        payer = requester,
        space = 8 + ApprovalRequest::INIT_SPACE,
        seeds = [b"request", requester.key().as_ref(), &request_id.to_le_bytes()],
        bump
    )]
    pub approval_request: Account<'info, ApprovalRequest>,

    #[account(mut)]
    pub requester: Signer<'info>,

    /// CHECK: This is the designated approver. We only store the pubkey.
    pub approver: UncheckedAccount<'info>,

    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct ApproveRequest<'info> {
    #[account(
        mut,
        seeds = [b"request", approval_request.requester.as_ref(), &approval_request.request_id.to_le_bytes()],
        bump = approval_request.bump,
        constraint = approval_request.approver == approver.key() @ AgentGateError::UnauthorizedApprover,
        constraint = approval_request.status == RequestStatus::Pending @ AgentGateError::RequestNotPending,
    )]
    pub approval_request: Account<'info, ApprovalRequest>,

    pub approver: Signer<'info>,
}

#[derive(Accounts)]
pub struct RejectRequest<'info> {
    #[account(
        mut,
        seeds = [b"request", approval_request.requester.as_ref(), &approval_request.request_id.to_le_bytes()],
        bump = approval_request.bump,
        constraint = approval_request.approver == approver.key() @ AgentGateError::UnauthorizedApprover,
        constraint = approval_request.status == RequestStatus::Pending @ AgentGateError::RequestNotPending,
    )]
    pub approval_request: Account<'info, ApprovalRequest>,

    pub approver: Signer<'info>,
}

#[derive(Accounts)]
pub struct CancelRequest<'info> {
    #[account(
        mut,
        seeds = [b"request", approval_request.requester.as_ref(), &approval_request.request_id.to_le_bytes()],
        bump = approval_request.bump,
        constraint = approval_request.requester == requester.key() @ AgentGateError::UnauthorizedRequester,
        constraint = approval_request.status == RequestStatus::Pending @ AgentGateError::RequestNotPending,
    )]
    pub approval_request: Account<'info, ApprovalRequest>,

    pub requester: Signer<'info>,
}

#[derive(Accounts)]
pub struct MarkExecuted<'info> {
    #[account(
        mut,
        seeds = [b"request", approval_request.requester.as_ref(), &approval_request.request_id.to_le_bytes()],
        bump = approval_request.bump,
        constraint = approval_request.requester == requester.key() @ AgentGateError::UnauthorizedRequester,
        constraint = approval_request.status == RequestStatus::Approved @ AgentGateError::RequestNotApproved,
    )]
    pub approval_request: Account<'info, ApprovalRequest>,

    pub requester: Signer<'info>,
}

// --- Program ---

#[program]
pub mod agent_gate {
    use super::*;

    pub fn create_request(
        ctx: Context<CreateRequest>,
        request_id: u64,
        action_hash: [u8; 32],
        description: String,
        metadata_uri: String,
        expires_in_seconds: i64,
    ) -> Result<()> {
        // Validate description length
        require!(description.len() <= 280, AgentGateError::DescriptionTooLong);
        // Validate metadata_uri length
        require!(metadata_uri.len() <= 200, AgentGateError::MetadataUriTooLong);
        // Validate expiry is non-negative
        require!(expires_in_seconds >= 0, AgentGateError::InvalidExpiry);
        // Validate requester != approver
        require!(
            ctx.accounts.requester.key() != ctx.accounts.approver.key(),
            AgentGateError::SelfApprovalNotAllowed
        );

        let clock = Clock::get()?;
        let request = &mut ctx.accounts.approval_request;

        request.requester = ctx.accounts.requester.key();
        request.approver = ctx.accounts.approver.key();
        request.action_hash = action_hash;
        request.description = description;
        request.status = RequestStatus::Pending;
        request.created_at = clock.unix_timestamp;
        request.updated_at = clock.unix_timestamp;
        request.expires_at = if expires_in_seconds > 0 {
            clock.unix_timestamp + expires_in_seconds
        } else {
            0 // No expiry
        };
        request.request_id = request_id;
        request.metadata_uri = metadata_uri;
        request.threshold = 1;
        request.approvals_count = 0;
        request.bump = ctx.bumps.approval_request;
        request._reserved = [0u8; 64];

        emit!(RequestCreated {
            request_id,
            requester: request.requester,
            approver: request.approver,
            action_hash,
            expires_at: request.expires_at,
        });

        Ok(())
    }

    pub fn approve_request(ctx: Context<ApproveRequest>) -> Result<()> {
        let request = &mut ctx.accounts.approval_request;
        let clock = Clock::get()?;

        // Check if expired
        if request.expires_at > 0 && clock.unix_timestamp > request.expires_at {
            request.status = RequestStatus::Expired;
            request.updated_at = clock.unix_timestamp;
            return err!(AgentGateError::RequestExpired);
        }

        request.approvals_count = 1;
        request.status = RequestStatus::Approved;
        request.updated_at = clock.unix_timestamp;

        emit!(RequestApproved {
            request_id: request.request_id,
            requester: request.requester,
            approver: request.approver,
        });

        Ok(())
    }

    pub fn reject_request(ctx: Context<RejectRequest>) -> Result<()> {
        let request = &mut ctx.accounts.approval_request;
        let clock = Clock::get()?;

        // Check if expired
        if request.expires_at > 0 && clock.unix_timestamp > request.expires_at {
            request.status = RequestStatus::Expired;
            request.updated_at = clock.unix_timestamp;
            return err!(AgentGateError::RequestExpired);
        }

        request.status = RequestStatus::Rejected;
        request.updated_at = clock.unix_timestamp;

        emit!(RequestRejected {
            request_id: request.request_id,
            requester: request.requester,
            approver: request.approver,
        });

        Ok(())
    }

    pub fn cancel_request(ctx: Context<CancelRequest>) -> Result<()> {
        let request = &mut ctx.accounts.approval_request;
        let clock = Clock::get()?;

        request.status = RequestStatus::Cancelled;
        request.updated_at = clock.unix_timestamp;

        emit!(RequestCancelled {
            request_id: request.request_id,
            requester: request.requester,
        });

        Ok(())
    }

    pub fn mark_executed(ctx: Context<MarkExecuted>) -> Result<()> {
        let request = &mut ctx.accounts.approval_request;
        let clock = Clock::get()?;

        request.status = RequestStatus::Executed;
        request.updated_at = clock.unix_timestamp;

        emit!(RequestExecuted {
            request_id: request.request_id,
            requester: request.requester,
            action_hash: request.action_hash,
        });

        Ok(())
    }
}
