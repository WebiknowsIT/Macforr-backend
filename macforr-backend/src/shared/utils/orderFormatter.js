const {
  formatIndianCurrency,
  formatFundingText,
  buildApplicationProgress,
  mapApplicationStatusForCorporate: mapLoanStatus,
} = require('./loanFormatter');
const {
  buildCardApplicationProgress,
  mapApplicationStatusForCorporate: mapCardStatus,
  formatCorporateCardRow,
} = require('./corporateCardFormatter');

const SERVICE_TYPES = ['loan', 'corporate_card'];

const STATUS_BUCKETS = {
  ALL: 'all',
  ACTIVE: 'active',
  ACTION_REQUIRED: 'action_required',
  COMPLETED: 'completed',
};

function parseMaybeJson(value, fallback = null) {
  if (value == null) return fallback;
  if (typeof value === 'object') return value;
  try {
    return JSON.parse(value);
  } catch {
    return fallback;
  }
}

function loanBucket(rawStatus) {
  if (rawStatus === 'under_review') return STATUS_BUCKETS.ACTION_REQUIRED;
  if (['applied'].includes(rawStatus)) return STATUS_BUCKETS.ACTIVE;
  if (['approved'].includes(rawStatus)) return STATUS_BUCKETS.ACTIVE;
  if (['disbursed', 'active', 'closed', 'rejected'].includes(rawStatus)) {
    return STATUS_BUCKETS.COMPLETED;
  }
  return STATUS_BUCKETS.ACTIVE;
}

function cardBucket(rawStatus) {
  if (rawStatus === 'under_review') return STATUS_BUCKETS.ACTION_REQUIRED;
  if (rawStatus === 'applied') return STATUS_BUCKETS.ACTIVE;
  if (['assigned', 'rejected', 'cancelled'].includes(rawStatus)) return STATUS_BUCKETS.COMPLETED;
  return STATUS_BUCKETS.ACTIVE;
}

function providerTypeFromName(name, serviceType) {
  const n = String(name || '').toLowerCase();
  if (n.includes('bank') || n.includes('hdfc') || n.includes('icici') || n.includes('axis') || n.includes('sbi')) {
    return 'BANK';
  }
  if (serviceType === 'corporate_card') return 'BANK';
  return 'NBFC';
}

function formatDateLabel(date) {
  if (!date) return null;
  const d = new Date(date);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });
}

function relativeStatusMessage(date) {
  if (!date) return null;
  const d = new Date(date);
  const diffMs = Date.now() - d.getTime();
  const mins = Math.floor(diffMs / 60000);
  if (mins < 60) return `Submitted ${Math.max(mins, 1)} minute${mins === 1 ? '' : 's'} ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `Submitted ${hours} hour${hours === 1 ? '' : 's'} ago`;
  const days = Math.floor(hours / 24);
  return `Submitted ${days} day${days === 1 ? '' : 's'} ago`;
}

function buildLoanAlert(rawStatus, docsPending) {
  if (rawStatus === 'under_review' || docsPending) {
    return {
      message: 'Additional Documents may be requested during assessment.',
      actionLabel: 'Upload',
      actionType: 'upload_documents',
    };
  }
  if (rawStatus === 'applied') {
    return {
      message: 'Application submitted',
      actionLabel: 'View Progress',
      actionType: 'view_progress',
    };
  }
  return null;
}

function buildCardAlert(rawStatus, docsPending) {
  if (rawStatus === 'under_review' || docsPending) {
    return {
      message: docsPending ? 'Additional Documents Required' : 'Agreement Pending',
      actionLabel: docsPending ? 'Upload' : 'Complete',
      actionType: docsPending ? 'upload_documents' : 'complete_agreement',
    };
  }
  if (rawStatus === 'applied') {
    return {
      message: 'Application submitted',
      actionLabel: 'View Progress',
      actionType: 'view_progress',
    };
  }
  return null;
}

function formatLoanOrderCard(row, { docsPending = false } = {}) {
  const rawStatus = row.status;
  const bucket = loanBucket(rawStatus);
  const providerName = row.company_name || row.title || 'Lender';

  return {
    id: Number(row.id),
    orderKey: `loan-${row.id}`,
    serviceType: 'loan',
    providerType: providerTypeFromName(providerName, 'loan'),
    providerName,
    logoUrl: row.logo_url || null,
    title: providerName,
    subtitle: row.title || formatFundingText(row.max_funding || row.requested_amount, row.funding_text),
    referenceCode: row.reference_code || null,
    appliedAt: row.created_at,
    appliedDateLabel: formatDateLabel(row.created_at),
    statusBucket: bucket,
    status: mapLoanStatus(rawStatus),
    rawStatus,
    statusMessage: relativeStatusMessage(row.created_at),
    alert: buildLoanAlert(rawStatus, docsPending),
    attributes: [
      {
        label: 'Maximum Funding',
        value:
          row.max_funding != null || row.funding_text
            ? formatFundingText(row.max_funding, row.funding_text)
            : formatFundingText(row.requested_amount),
      },
      {
        label: 'Disbursement Time',
        value: row.processing_time || '—',
      },
      ...(row.requested_amount != null
        ? [{ label: 'Requested Amount', value: formatIndianCurrency(row.requested_amount) }]
        : []),
    ],
    cardPreview: null,
    linkedApis: {
      orderDetail: `/api/corporate/orders/loan/${row.id}`,
      applicationDetail: `/api/corporate/loans/applications/${row.id}`,
      productDetail: row.loan_id ? `/api/corporate/loans/${row.loan_id}` : null,
    },
  };
}

function formatCardOrderCard(row, { docsPending = false } = {}) {
  const rawStatus = row.status;
  const bucket = cardBucket(rawStatus);
  const providerName = row.bank || 'Bank';
  const meta = parseMaybeJson(row.meta, {}) || {};
  const issued = meta.issuedCard || meta.cardPreview || null;

  return {
    id: Number(row.id),
    orderKey: `corporate_card-${row.id}`,
    serviceType: 'corporate_card',
    providerType: providerTypeFromName(providerName, 'corporate_card'),
    providerName,
    logoUrl: row.logo_url || null,
    title: providerName,
    subtitle: row.subtitle || 'Corporate Card',
    referenceCode: row.reference_code || null,
    appliedAt: row.created_at,
    appliedDateLabel: formatDateLabel(row.created_at),
    statusBucket: bucket,
    status: mapCardStatus(rawStatus),
    rawStatus,
    statusMessage: relativeStatusMessage(row.created_at),
    alert: buildCardAlert(rawStatus, docsPending),
    attributes: [
      { label: 'Credit Limit', value: row.credit_limit || '—' },
      { label: 'Joining Fee', value: row.annual_fee != null ? `₹${row.annual_fee}` : '₹0' },
      ...(row.employee_cards != null
        ? [{ label: 'Employee Cards', value: String(row.employee_cards) }]
        : []),
      ...(row.rewards || row.lounge_access
        ? [{ label: 'Rewards', value: row.lounge_access || row.rewards || '—' }]
        : []),
    ],
    cardPreview: {
      imageUrl: row.card_image_url || null,
      network: row.network || null,
      maskedNumber: issued?.maskedNumber || '**** **** **** ****',
      holderName: issued?.holderName || null,
      expiry: issued?.expiry || null,
    },
    linkedApis: {
      orderDetail: `/api/corporate/orders/corporate_card/${row.id}`,
      applicationDetail: `/api/corporate/corporate-cards/applications/${row.id}`,
      productDetail: row.corporate_card_id
        ? `/api/corporate/corporate-cards/${row.corporate_card_id}`
        : null,
    },
  };
}

function enhanceProgress(steps, { appliedAt, reviewedAt, completedAt, docsPending }) {
  return (steps || []).map((step, index) => {
    let status = step.status;
    let action = null;

    if (docsPending && (step.key === 'documents' || step.key === 'review') && status === 'in_progress') {
      status = 'action_required';
      action = {
        label: 'Additional Documents Required',
        actionType: 'upload_documents',
      };
    }

    let at = null;
    if (index === 0) at = appliedAt;
    else if (status === 'completed' || status === 'in_progress' || status === 'action_required') {
      at = reviewedAt || appliedAt;
    }
    if (step.isCompleted && completedAt) at = completedAt;

    return {
      ...step,
      status,
      badge:
        status === 'completed'
          ? 'Complete'
          : status === 'in_progress'
            ? 'In Progress'
            : status === 'action_required'
              ? 'Action Required'
              : status === 'failed'
                ? 'Failed'
                : 'Pending',
      at: at || null,
      atLabel: at
        ? new Date(at).toLocaleString('en-IN', {
            day: '2-digit',
            month: 'long',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
          })
        : null,
      action,
    };
  });
}

function formatLoanOrderDetail(row, user, corporate, documents) {
  const docsPending = (documents || []).some((d) => d.status === 'required');
  const card = formatLoanOrderCard(row, { docsPending });
  const fulfilled = ['disbursed', 'active', 'closed'].includes(row.status);

  return {
    ...card,
    overview: {
      appliedDate: formatDateLabel(row.created_at),
      accountType: row.title || 'Business Loan',
      requestedAmount: formatIndianCurrency(row.requested_amount),
      requestedTenure: row.requested_tenure ? `${row.requested_tenure} months` : null,
      interestRate:
        (row.loan_interest_rate != null ? row.loan_interest_rate : row.interest_rate) != null
          ? `${Number(row.loan_interest_rate != null ? row.loan_interest_rate : row.interest_rate)}%`
          : null,
      emi: row.emi_amount != null ? formatIndianCurrency(row.emi_amount) : null,
      processingTime: row.processing_time || null,
    },
    review: {
      companyName: corporate.company_name,
      ownerName: user.name,
      email: user.email,
      phone: user.phone,
    },
    progressTracker: enhanceProgress(buildApplicationProgress(row.status), {
      appliedAt: row.created_at,
      reviewedAt: row.approved_at || row.updated_at,
      completedAt: row.disbursed_at,
      docsPending,
    }),
    documents: {
      required: (documents || []).filter((d) => d.status === 'required'),
      uploaded: (documents || []).filter((d) => d.status === 'uploaded' || d.status === 'submitted'),
      canSubmit: (documents || []).length > 0 && (documents || []).every((d) => d.status !== 'required'),
    },
    actions: {
      contactSupport: true,
      downloadAgreementUrl: null,
      downloadLabel: fulfilled ? 'Download Agreement' : 'Download',
    },
    fulfillment: fulfilled
      ? {
          success: true,
          message: 'Service fulfilled successfully',
          headline: providerTypeFromName(card.providerName, 'loan'),
        }
      : null,
    message:
      row.status === 'rejected'
        ? 'Application not approved'
        : fulfilled
          ? 'Service fulfilled successfully'
          : row.status === 'approved'
            ? 'Application Approved'
            : 'Track your application progress',
  };
}

function formatCardOrderDetail(row, user, corporate, documents) {
  const docsPending = (documents || []).some((d) => d.status === 'required');
  const card = formatCardOrderCard(row, { docsPending });
  const fulfilled = row.status === 'assigned';
  const product = {
    id: row.corporate_card_id,
    bank: row.bank,
    subtitle: row.subtitle,
    credit_limit: row.credit_limit,
    annual_fee: row.annual_fee,
    logo_url: row.logo_url,
    card_image_url: row.card_image_url,
    network: row.network,
    employee_cards: row.employee_cards,
    rewards: row.rewards,
    lounge_access: row.lounge_access,
    terms_url: row.terms_url,
  };

  return {
    ...card,
    overview: {
      appliedDate: formatDateLabel(row.created_at),
      accountType: row.subtitle || 'Corporate Card',
      creditLimit: row.credit_limit || '—',
      joiningFee: row.annual_fee != null ? `₹${row.annual_fee}` : '₹0',
      employeeCards: row.employee_cards != null ? String(row.employee_cards) : null,
      rewards: row.lounge_access || row.rewards || null,
    },
    product: formatCorporateCardRow(product, { summary: true }),
    review: {
      companyName: corporate.company_name,
      ownerName: user.name,
      email: user.email,
      phone: user.phone,
    },
    progressTracker: enhanceProgress(buildCardApplicationProgress(row.status), {
      appliedAt: row.created_at,
      reviewedAt: row.reviewed_at || row.updated_at,
      completedAt: row.assigned_at,
      docsPending,
    }),
    documents: {
      required: (documents || []).filter((d) => d.status === 'required'),
      uploaded: (documents || []).filter((d) => d.status === 'uploaded' || d.status === 'submitted'),
      canSubmit: (documents || []).length > 0 && (documents || []).every((d) => d.status !== 'required'),
    },
    actions: {
      contactSupport: true,
      downloadAgreementUrl: row.terms_url || null,
      downloadLabel: 'Download Agreement',
    },
    fulfillment: fulfilled
      ? {
          success: true,
          message: 'Service fulfilled successfully',
          cardPreview: card.cardPreview,
          attributes: card.attributes,
        }
      : null,
    eligibilityNote: row.eligibility_note || null,
    rejectionReason: row.rejection_reason || null,
    message:
      row.status === 'rejected'
        ? 'Application not approved'
        : fulfilled
          ? 'Service fulfilled successfully'
          : 'Track your application progress',
  };
}

function groupOrdersByDate(items) {
  const groups = new Map();
  for (const item of items) {
    const key = item.appliedDateLabel || 'Unknown';
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(item);
  }
  return Array.from(groups.entries()).map(([dateLabel, orders]) => ({
    dateLabel,
    orders,
  }));
}

module.exports = {
  SERVICE_TYPES,
  STATUS_BUCKETS,
  loanBucket,
  cardBucket,
  formatLoanOrderCard,
  formatCardOrderCard,
  formatLoanOrderDetail,
  formatCardOrderDetail,
  groupOrdersByDate,
  parseMaybeJson,
};
