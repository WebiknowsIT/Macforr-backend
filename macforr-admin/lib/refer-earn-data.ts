export type ReferrerRecord = {
  id: number
  name: string
  email: string
  referrals: number
  conversions: number
  rewards: number
  conversionRate: string
  referralCode: string
  joinedAt: string
  payoutMethod: string
  rewardUsage: string[]
  rewardRate: number
  referralHistory: Array<{
    id: string
    referredInvestor: string
    joinedAt: string
    investmentProduct: string
    investmentAmount: number
    rewardEarned: number
    status: 'joined' | 'invested'
  }>
  status: 'active' | 'paused'
  notes: string
}

export const topReferrers: ReferrerRecord[] = [
  {
    id: 1,
    name: 'Rajesh Kumar',
    email: 'rajesh.k@email.com',
    referrals: 145,
    conversions: 92,
    rewards: 92000,
    conversionRate: '63.4%',
    referralCode: 'RAJ92X',
    joinedAt: '2024-01-15',
    payoutMethod: 'Bank Transfer',
    rewardUsage: ['Withdraw to bank', 'Use in app for unlisted shares', 'Use in app for gold and FD'],
    rewardRate: 5,
    referralHistory: [
      {
        id: 'ref-his-001',
        referredInvestor: 'Manoj Verma',
        joinedAt: '2024-03-04',
        investmentProduct: 'ByteDance India Unlisted Shares',
        investmentAmount: 2000,
        rewardEarned: 100,
        status: 'invested',
      },
      {
        id: 'ref-his-002',
        referredInvestor: 'Neha Kapoor',
        joinedAt: '2024-03-12',
        investmentProduct: 'Gold 24K',
        investmentAmount: 5000,
        rewardEarned: 250,
        status: 'invested',
      },
      {
        id: 'ref-his-003',
        referredInvestor: 'Rohit Saini',
        joinedAt: '2024-03-22',
        investmentProduct: 'Account Created',
        investmentAmount: 0,
        rewardEarned: 0,
        status: 'joined',
      },
    ],
    status: 'active',
    notes: 'High-performing referrer from investor network campaign. Rewards can be withdrawn or used inside the app for new investments.',
  },
  {
    id: 2,
    name: 'Priya Sharma',
    email: 'priya.s@email.com',
    referrals: 128,
    conversions: 85,
    rewards: 85000,
    conversionRate: '66.4%',
    referralCode: 'PRI85P',
    joinedAt: '2024-01-22',
    payoutMethod: 'UPI',
    rewardUsage: ['Withdraw to UPI', 'Use in app for share purchases'],
    rewardRate: 4,
    referralHistory: [
      {
        id: 'ref-his-004',
        referredInvestor: 'Aakash Jain',
        joinedAt: '2024-03-09',
        investmentProduct: 'Oyo Rooms Unlisted Shares',
        investmentAmount: 3500,
        rewardEarned: 140,
        status: 'invested',
      },
      {
        id: 'ref-his-005',
        referredInvestor: 'Simran Arora',
        joinedAt: '2024-03-19',
        investmentProduct: 'Silver 999',
        investmentAmount: 4200,
        rewardEarned: 168,
        status: 'invested',
      },
    ],
    status: 'active',
    notes: 'Strong conversion rate from premium-user segment. Reward balance is commonly reused for investment orders in the app.',
  },
  {
    id: 3,
    name: 'Amit Patel',
    email: 'amit.p@email.com',
    referrals: 116,
    conversions: 78,
    rewards: 78000,
    conversionRate: '67.2%',
    referralCode: 'AMI78A',
    joinedAt: '2024-02-03',
    payoutMethod: 'Bank Transfer',
    rewardUsage: ['Withdraw to bank', 'Use in app for unlisted shares', 'Use in app for fixed deposits'],
    rewardRate: 5,
    referralHistory: [
      {
        id: 'ref-his-006',
        referredInvestor: 'Nitin Shah',
        joinedAt: '2024-03-02',
        investmentProduct: 'FD - 1 Year @ 7.5%',
        investmentAmount: 10000,
        rewardEarned: 500,
        status: 'invested',
      },
      {
        id: 'ref-his-007',
        referredInvestor: 'Pooja Menon',
        joinedAt: '2024-03-21',
        investmentProduct: 'Swiggy Unlisted Shares',
        investmentAmount: 8000,
        rewardEarned: 400,
        status: 'invested',
      },
    ],
    status: 'active',
    notes: 'Best-performing finance community ambassador. Investors often split rewards between withdrawal and in-app deployment.',
  },
  {
    id: 4,
    name: 'Sunita Verma',
    email: 'sunita.v@email.com',
    referrals: 102,
    conversions: 68,
    rewards: 68000,
    conversionRate: '66.7%',
    referralCode: 'SUN68S',
    joinedAt: '2024-02-11',
    payoutMethod: 'Wallet Credit',
    rewardUsage: ['Use in app for investment wallet', 'Use in app for gold and silver'],
    rewardRate: 3,
    referralHistory: [
      {
        id: 'ref-his-008',
        referredInvestor: 'Deepak Kulkarni',
        joinedAt: '2024-03-05',
        investmentProduct: 'Gold 24K',
        investmentAmount: 3000,
        rewardEarned: 90,
        status: 'invested',
      },
    ],
    status: 'paused',
    notes: 'Temporarily paused pending payout verification. Wallet rewards remain usable inside the app for investments.',
  },
  {
    id: 5,
    name: 'Vikram Singh',
    email: 'vikram.s@email.com',
    referrals: 98,
    conversions: 62,
    rewards: 62000,
    conversionRate: '63.3%',
    referralCode: 'VIK62V',
    joinedAt: '2024-02-18',
    payoutMethod: 'Bank Transfer',
    rewardUsage: ['Withdraw to bank', 'Use in app for unlisted shares'],
    rewardRate: 5,
    referralHistory: [
      {
        id: 'ref-his-009',
        referredInvestor: 'Harsh Gupta',
        joinedAt: '2024-03-07',
        investmentProduct: 'PharmEasy Unlisted Shares',
        investmentAmount: 6500,
        rewardEarned: 325,
        status: 'invested',
      },
      {
        id: 'ref-his-010',
        referredInvestor: 'Ishita Rao',
        joinedAt: '2024-03-25',
        investmentProduct: 'Account Created',
        investmentAmount: 0,
        rewardEarned: 0,
        status: 'joined',
      },
    ],
    status: 'active',
    notes: 'Consistent referrals from retail investor group. Referrals regularly reuse earned rewards for additional buy orders.',
  },
]

export function getReferrerById(id: number) {
  return topReferrers.find((referrer) => referrer.id === id)
}
