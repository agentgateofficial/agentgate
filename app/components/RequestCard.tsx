import { FC, useState } from 'react';
import { ApprovalRequest } from '../lib/agentgate';

interface RequestCardProps {
  request: ApprovalRequest;
  onApprove: () => Promise<void>;
  onReject: () => Promise<void>;
}

export const RequestCard: FC<RequestCardProps> = ({ request, onApprove, onReject }) => {
  const [approving, setApproving] = useState(false);
  const [rejecting, setRejecting] = useState(false);

  const handleApprove = async () => {
    setApproving(true);
    try {
      await onApprove();
    } finally {
      setApproving(false);
    }
  };

  const handleReject = async () => {
    setRejecting(true);
    try {
      await onReject();
    } finally {
      setRejecting(false);
    }
  };

  const formatTimestamp = (date: Date) => {
    return date.toLocaleString();
  };

  const getTimeRemaining = () => {
    if (!request.expiresAt) return null;
    
    const now = Date.now();
    const expiresAtMs = request.expiresAt.getTime();
    const remaining = Math.floor((expiresAtMs - now) / 1000);
    
    if (remaining <= 0) return 'Expired';
    
    const hours = Math.floor(remaining / 3600);
    const minutes = Math.floor((remaining % 3600) / 60);
    
    if (hours > 0) return `${hours}h ${minutes}m remaining`;
    return `${minutes}m remaining`;
  };

  const isExpired = request.isExpired;
  const timeRemaining = getTimeRemaining();

  return (
    <div className={`bg-gray-800 rounded-lg border ${isExpired ? 'border-red-800' : 'border-gray-700'} p-6 hover:border-purple-600 transition-colors`}>
      {/* Header */}
      <div className="flex justify-between items-start mb-4">
        <h3 className="font-semibold text-lg text-purple-400">
          Request #{request.requestId.toString().slice(-8)}
        </h3>
        {isExpired && (
          <span className="px-2 py-1 bg-red-900/50 text-red-400 text-xs rounded-full">
            Expired
          </span>
        )}
      </div>

      {/* Description */}
      <div className="mb-4">
        <p className="text-gray-300 text-sm leading-relaxed">
          {request.description}
        </p>
      </div>

      {/* Details */}
      <div className="space-y-2 mb-4 text-sm">
        <div>
          <span className="text-gray-500">Requester:</span>
          <div className="font-mono text-xs text-gray-400 break-all mt-1">
            {request.requester.toString()}
          </div>
        </div>
        
        <div>
          <span className="text-gray-500">Action Hash:</span>
          <div className="font-mono text-xs text-gray-400 break-all mt-1">
            {Buffer.from(request.actionHash).toString('hex').slice(0, 32)}...
          </div>
        </div>

        <div className="flex justify-between text-xs">
          <span className="text-gray-500">Created: {formatTimestamp(request.createdAt)}</span>
        </div>
        
        {timeRemaining && (
          <div className={`text-xs font-semibold ${isExpired ? 'text-red-400' : 'text-yellow-400'}`}>
            {timeRemaining}
          </div>
        )}
      </div>

      {/* Actions */}
      {!isExpired && (
        <div className="flex gap-2">
          <button
            onClick={handleApprove}
            disabled={approving || rejecting}
            className="flex-1 px-4 py-2 bg-green-600 hover:bg-green-700 disabled:bg-gray-700 disabled:cursor-not-allowed rounded-lg font-medium transition-colors"
          >
            {approving ? 'Approving...' : 'Approve'}
          </button>
          <button
            onClick={handleReject}
            disabled={approving || rejecting}
            className="flex-1 px-4 py-2 bg-red-600 hover:bg-red-700 disabled:bg-gray-700 disabled:cursor-not-allowed rounded-lg font-medium transition-colors"
          >
            {rejecting ? 'Rejecting...' : 'Reject'}
          </button>
        </div>
      )}
    </div>
  );
};
