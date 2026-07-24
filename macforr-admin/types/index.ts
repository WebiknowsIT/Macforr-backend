// Type definitions for the admin panel
export * from './auth'
export * from './system-users'

export type UserStatus = 'active' | 'inactive' | 'blocked' | 'suspended';
export type KYCStatus = 'pending' | 'approved' | 'rejected' | 'under_review';
export type TransactionStatus = 'completed' | 'pending' | 'failed' | 'processing';
export type InvestmentType = 'unlisted_shares' | 'gold' | 'silver' | 'fixed_deposit';

export interface Corporate {
  id: string;
  name: string;
  email: string;
  phone: string;
  registrationNumber: string;
  gst: string;
  status: UserStatus;
  createdAt: string;
  totalInvestors: number;
  totalInvestments: number;
}

export interface Investor {
  id: string;
  name: string;
  email: string;
  phone: string;
  corporateId: string;
  corporateName: string;
  kycStatus: KYCStatus;
  status: UserStatus;
  createdAt: string;
  totalInvestments: number;
  riskScore: number;
}

export interface KYCDocument {
  id: string;
  entityType: 'investor' | 'corporate';
  entityId: string;
  entityName: string;
  entityEmail: string;
  investorId?: string;
  investorName?: string;
  investorEmail?: string;
  corporateId?: string;
  corporateName?: string;
  panNumber: string;
  aadhaarNumber: string;
  panDocument: string;
  aadhaarDocument: string;
  status: KYCStatus;
  submittedAt: string;
  contactPhone?: string;
  registrationNumber?: string;
  documentLabelPrimary?: string;
  documentLabelSecondary?: string;
  reviewedAt?: string;
  reviewedBy?: string;
  rejectionReason?: string;
}

export interface UnlistedShare {
  id: string;
  companyName: string;
  symbol: string;
  type: 'internal' | 'external';
  corporateId?: string;
  corporateName?: string;
  price: number;
  availableQty: number;
  minInvestment: number;
  sector: string;
  lastUpdated: string;
  syncStatus?: 'synced' | 'pending' | 'error';
}

export interface Transaction {
  id: string;
  investorId: string;
  investorName: string;
  type: InvestmentType;
  assetName: string;
  /** Alias used by some screens; prefer assetName */
  unlistedShareName?: string;
  amount: number;
  quantity: number;
  status: TransactionStatus;
  createdAt: string;
}

export interface DashboardStats {
  totalCorporates: number;
  totalInvestors: number;
  kycPending: number;
  totalInvestments: number;
  monthlyGrowth: {
    corporates: number;
    investors: number;
    investments: number;
  };
}

export interface ChartData {
  name: string;
  value: number;
}

export interface AuditLog {
  id: string;
  adminName: string;
  action: string;
  targetType: string;
  targetId: string;
  timestamp: string;
  details: string;
}
