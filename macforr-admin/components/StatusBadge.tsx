import { Badge } from './ui/badge';
import { cn } from '@/lib/utils';
import type { KYCStatus, UserStatus, TransactionStatus } from '@/types';

interface StatusBadgeProps {
  status: KYCStatus | UserStatus | TransactionStatus | string;
  className?: string;
}

const statusConfig = {
  // KYC Status
  pending: { label: 'Pending', className: 'bg-yellow-50 text-yellow-700 border-yellow-200' },
  pending_approval: { label: 'Pending approval', className: 'bg-yellow-50 text-yellow-700 border-yellow-200' },
  approved: { label: 'Approved', className: 'bg-green-50 text-green-700 border-green-200' },
  rejected: { label: 'Rejected', className: 'bg-red-50 text-red-700 border-red-200' },
  under_review: { label: 'Under Review', className: 'bg-blue-50 text-blue-700 border-blue-200' },
  
  // User Status
  active: { label: 'Active', className: 'bg-green-50 text-green-700 border-green-200' },
  inactive: { label: 'Inactive', className: 'bg-gray-50 text-gray-700 border-gray-200' },
  blocked: { label: 'Blocked', className: 'bg-red-50 text-red-700 border-red-200' },
  suspended: { label: 'Suspended', className: 'bg-orange-50 text-orange-700 border-orange-200' },
  
  // Transaction Status
  completed: { label: 'Completed', className: 'bg-green-50 text-green-700 border-green-200' },
  success: { label: 'Success', className: 'bg-green-50 text-green-700 border-green-200' },
  processing: { label: 'Processing', className: 'bg-blue-50 text-blue-700 border-blue-200' },
  failed: { label: 'Failed', className: 'bg-red-50 text-red-700 border-red-200' },
  cancelled: { label: 'Cancelled', className: 'bg-slate-100 text-slate-700 border-slate-200' },
  
  // Sync Status
  synced: { label: 'Synced', className: 'bg-green-50 text-green-700 border-green-200' },
  error: { label: 'Error', className: 'bg-red-50 text-red-700 border-red-200' },

  // Corporate card statuses
  applied: { label: 'Applied', className: 'bg-amber-50 text-amber-700 border-amber-200' },
  assigned: { label: 'Assigned', className: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  draft: { label: 'Draft', className: 'bg-slate-100 text-slate-700 border-slate-200' },

  // Loan application statuses
  disbursed: { label: 'Disbursed', className: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  closed: { label: 'Closed', className: 'bg-slate-100 text-slate-700 border-slate-200' },
};

export function StatusBadge({ status, className }: StatusBadgeProps) {
  const config = statusConfig[status as keyof typeof statusConfig] || {
    label: status,
    className: 'bg-gray-50 text-gray-700 border-gray-200',
  };

  return (
    <Badge
      variant="outline"
      className={cn('border font-medium', config.className, className)}
    >
      {config.label}
    </Badge>
  );
}
