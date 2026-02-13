import { FC, useEffect, useState } from 'react';
import { useConnection, useWallet } from '@solana/wallet-adapter-react';
import { WalletMultiButton } from '@solana/wallet-adapter-react-ui';
import { AgentGateClient, ApprovalRequest, RequestStatus, AGENTGATE_PROGRAM_ID } from '../lib/agentgate';
import { RequestCard } from './RequestCard';

export const Dashboard: FC = () => {
  const { connection } = useConnection();
  const wallet = useWallet();
  const [requests, setRequests] = useState<ApprovalRequest[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!wallet.publicKey) {
      setRequests([]);
      return;
    }

    loadRequests();
    
    // Poll for updates every 10 seconds
    const interval = setInterval(loadRequests, 10000);
    return () => clearInterval(interval);
  }, [wallet.publicKey]);

  const loadRequests = async () => {
    if (!wallet.publicKey || !wallet.signTransaction) return;

    setLoading(true);
    setError(null);

    try {
      const client = new AgentGateClient({
        connection,
        wallet: wallet as any,
        programId: AGENTGATE_PROGRAM_ID,
      });

      const allRequests = await client.getRequestsForApprover(wallet.publicKey);
      
      // Filter to show only pending requests by default
      const pendingRequests = allRequests.filter(r => r.status === RequestStatus.Pending);
      
      setRequests(pendingRequests);
    } catch (err: any) {
      console.error('Error loading requests:', err);
      setError(err.message || 'Failed to load approval requests');
    } finally {
      setLoading(false);
    }
  };

  const handleApprove = async (request: ApprovalRequest) => {
    if (!wallet.publicKey || !wallet.signTransaction) return;

    try {
      const client = new AgentGateClient({
        connection,
        wallet: wallet as any,
        programId: AGENTGATE_PROGRAM_ID,
      });

      await client.approveRequest(request.requester, BigInt(request.requestId));
      
      // Reload requests after approval
      await loadRequests();
    } catch (err: any) {
      console.error('Error approving request:', err);
      alert('Failed to approve: ' + (err.message || 'Unknown error'));
    }
  };

  const handleReject = async (request: ApprovalRequest) => {
    if (!wallet.publicKey || !wallet.signTransaction) return;

    try {
      const client = new AgentGateClient({
        connection,
        wallet: wallet as any,
        programId: AGENTGATE_PROGRAM_ID,
      });

      await client.rejectRequest(request.requester, BigInt(request.requestId));
      
      // Reload requests after rejection
      await loadRequests();
    } catch (err: any) {
      console.error('Error rejecting request:', err);
      alert('Failed to reject: ' + (err.message || 'Unknown error'));
    }
  };

  return (
    <div className="min-h-screen bg-gray-900 text-white">
      <header className="border-b border-gray-800 bg-gray-900/50 backdrop-blur-sm sticky top-0 z-10">
        <div className="container mx-auto px-4 py-4 flex justify-between items-center">
          <h1 className="text-2xl font-bold bg-gradient-to-r from-purple-400 to-pink-600 bg-clip-text text-transparent">
            AgentGate Dashboard
          </h1>
          <WalletMultiButton className="!bg-purple-600 hover:!bg-purple-700" />
        </div>
      </header>

      <main className="container mx-auto px-4 py-8">
        {!wallet.publicKey ? (
          <div className="text-center py-20">
            <div className="inline-block p-8 bg-gray-800 rounded-lg border border-gray-700">
              <svg className="w-16 h-16 mx-auto mb-4 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
              </svg>
              <h2 className="text-xl font-semibold mb-2">Connect Your Wallet</h2>
              <p className="text-gray-400 mb-6">Connect your Solana wallet to view and manage approval requests</p>
              <WalletMultiButton className="!bg-purple-600 hover:!bg-purple-700" />
            </div>
          </div>
        ) : (
          <>
            <div className="mb-6 flex justify-between items-center">
              <div>
                <h2 className="text-2xl font-bold mb-1">Pending Approvals</h2>
                <p className="text-gray-400">Review and approve AI agent actions</p>
              </div>
              <button
                onClick={loadRequests}
                disabled={loading}
                className="px-4 py-2 bg-gray-800 hover:bg-gray-700 rounded-lg border border-gray-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                {loading ? 'Refreshing...' : 'Refresh'}
              </button>
            </div>

            {error && (
              <div className="mb-6 p-4 bg-red-900/20 border border-red-800 rounded-lg text-red-400">
                {error}
              </div>
            )}

            {loading && requests.length === 0 ? (
              <div className="text-center py-12">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-purple-500 mx-auto"></div>
                <p className="mt-4 text-gray-400">Loading requests...</p>
              </div>
            ) : requests.length === 0 ? (
              <div className="text-center py-12">
                <div className="inline-block p-8 bg-gray-800 rounded-lg border border-gray-700">
                  <svg className="w-16 h-16 mx-auto mb-4 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  <h3 className="text-xl font-semibold mb-2">No Pending Requests</h3>
                  <p className="text-gray-400">You don't have any approval requests at the moment</p>
                </div>
              </div>
            ) : (
              <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                {requests.map((request) => (
                  <RequestCard
                    key={request.address.toString()}
                    request={request}
                    onApprove={() => handleApprove(request)}
                    onReject={() => handleReject(request)}
                  />
                ))}
              </div>
            )}
          </>
        )}
      </main>
    </div>
  );
};
