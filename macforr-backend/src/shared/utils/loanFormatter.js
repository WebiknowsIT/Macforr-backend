const { resolvePublicUploadUrl } = require('../middlewares/upload.middleware');

function formatIndianCurrency(amount) {
  if (amount == null || amount === '') return '₹0';
  if (typeof amount === 'string') {
    const trimmed = amount.trim();
    if (/^₹/.test(trimmed) || /^rs\.?\s?/i.test(trimmed) || /^inr\s?/i.test(trimmed)) {
      return trimmed;
    }
  }

  const value = Number(String(amount).replace(/[^\d.-]/g, ''));
  if (!Number.isFinite(value)) return String(amount);
  return `₹${Math.round(value).toLocaleString('en-IN')}`;
}

function formatFundingText(amount, fallbackText) {
  if (fallbackText != null && String(fallbackText).trim() !== '') {
    const text = String(fallbackText).trim();
    if (/^₹/.test(text) || /^rs\.?\s?/i.test(text) || /^inr\s?/i.test(text)) {
      return text;
    }
    return `₹${text}`;
  }

  if (typeof amount === 'string') {
    const text = amount.trim();
    if (/^₹/.test(text) || /^rs\.?\s?/i.test(text) || /^inr\s?/i.test(text) || /lakh|crore/i.test(text)) {
      return /^₹|^rs\.?|^inr/i.test(text) ? text : `₹${text}`;
    }
  }

  const value = Number(String(amount || 0).replace(/[^\d.-]/g, ''));
  if (!Number.isFinite(value)) {
    return amount == null || amount === '' ? '—' : String(amount);
  }

  if (value >= 100000) {
    const lakhs = value / 100000;
    const formatted = Number.isInteger(lakhs) ? lakhs : Number(lakhs.toFixed(1));
    return `₹${formatted} Lakhs`;
  }

  return formatIndianCurrency(value);
}

function calculateEmi(principal, annualRate, tenureMonths) {
  const amount = Number(principal || 0);
  const months = Number(tenureMonths || 0);
  const rate = Number(annualRate || 0);

  if (!amount || !months || !rate) return null;

  const monthlyRate = rate / 12 / 100;
  if (monthlyRate === 0) return amount / months;

  const factor = (1 + monthlyRate) ** months;
  return (amount * monthlyRate * factor) / (factor - 1);
}

function formatRoi(rate) {
  if (rate == null || rate === '') return undefined;
  return `${Number(rate)}%`;
}

function parseJsonArray(value) {
  if (!value) return [];
  if (Array.isArray(value)) return value;
  if (typeof value === 'string') {
    try {
      const parsed = JSON.parse(value);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }
  return [];
}

function parseJsonObject(value) {
  if (!value) return null;
  if (typeof value === 'object') return value;
  if (typeof value === 'string') {
    try {
      return JSON.parse(value);
    } catch {
      return null;
    }
  }
  return null;
}

function computeMatchScore(loan, filters = {}) {
  let score = Number(loan.approval_score || 50);

  if (filters.maxFunding) {
    const requested = Number(filters.maxFunding);
    const available = Number(loan.max_funding || loan.principal_amount || 0);
    if (available >= requested) {
      score += 15;
    } else if (available >= requested * 0.8) {
      score += 8;
    } else {
      score -= 10;
    }
  }

  if (filters.tenure) {
    const requestedTenure = Number(filters.tenure);
    const loanTenure = Number(loan.tenure_months || 0);
    if (loanTenure === requestedTenure) {
      score += 10;
    } else if (Math.abs(loanTenure - requestedTenure) <= 12) {
      score += 5;
    }
  }

  if (loan.is_featured) score += 5;

  return Math.max(0, Math.min(100, score));
}

function formatCorporateLoanCard(loan, filters = {}) {
  const maxFunding = Number(loan.max_funding || loan.principal_amount || 0);
  const tenure = Number(loan.tenure_months || 0);
  const emiValue = loan.emi_amount != null
    ? Number(loan.emi_amount)
    : calculateEmi(maxFunding, loan.interest_rate, tenure);

  const approval = computeMatchScore(loan, filters);

  const card = {
    id: loan.id,
    company: loan.company_name || loan.title || 'Lender',
    category: loan.category,
    maxFunding,
    tenure,
    fundingText: formatFundingText(maxFunding, loan.funding_text),
    processing: loan.processing_time || null,
    type: loan.loan_type || null,
  };

  const tags = parseJsonArray(loan.tags);
  if (tags.length) card.tags = tags;

  if (loan.flexibility != null) card.flexibility = Number(loan.flexibility);

  if (loan.badge) {
    card.badge = loan.badge;
  } else if (approval >= 85) {
    card.badge = 'Best Match ✨';
  }

  const roi = formatRoi(loan.interest_rate);
  if (roi) card.roi = roi;

  if (emiValue != null) card.emi = formatIndianCurrency(emiValue);

  if (loan.approval_score != null || filters.maxFunding || filters.tenure) {
    card.approval = approval;
  }

  if (loan.logo_url) {
    card.logoUrl = resolvePublicUploadUrl(loan.logo_url);
  }

  return card;
}

function formatCorporateLoanDetail(loan, filters = {}) {
  const card = formatCorporateLoanCard(loan, filters);

  return {
    ...card,
    title: loan.title || loan.company_name,
    description: loan.description || null,
    minCibil: loan.min_cibil != null ? Number(loan.min_cibil) : null,
    industries: parseJsonArray(loan.industries),
    charges: parseJsonObject(loan.charges) || {
      processingFee: 'Up to 3%',
      foreclosureCharges: 'As per lender policy',
      documentationCharges: 'Nil',
    },
    documentsRequired: parseJsonArray(loan.documents_required).length
      ? parseJsonArray(loan.documents_required)
      : [
          'PAN Verified',
          'Active Business Account',
          'Valid Company Profile',
          'Required Business Vintage',
        ],
    loanProcess: parseJsonArray(loan.loan_process).length
      ? parseJsonArray(loan.loan_process)
      : [
          'Complete your profile',
          'KYC & Bank A/C Verification',
          'Agreement Signing',
          'Address Verification & Disbursal',
        ],
    keyFacts: {
      maxFunding: card.maxFunding,
      tenure: card.tenure,
      roi: card.roi || null,
      emi: card.emi || null,
      processing: card.processing,
      approval: card.approval || null,
      flexibility: card.flexibility || null,
    },
  };
}

function mapApplicationStatusForCorporate(status) {
  const map = {
    applied: 'pending',
    under_review: 'in_review',
    approved: 'approved',
    rejected: 'rejected',
    disbursed: 'fulfilled',
    active: 'active',
    closed: 'completed',
    cancelled: 'cancelled',
  };

  return map[status] || status;
}

function buildApplicationProgress(status) {
  const steps = [
    { key: 'submitted', label: 'Application Submitted' },
    { key: 'documents', label: 'Documents Verified' },
    { key: 'assessment', label: 'Credit Assessment' },
    { key: 'decision', label: 'Approval / Decision' },
    { key: 'disbursal', label: 'Disbursal' },
  ];

  if (status === 'cancelled') {
    return steps.map((step, index) => ({
      ...step,
      status: index === 0 ? 'cancelled' : 'pending',
      isCompleted: false,
    }));
  }

  const statusOrder = {
    applied: 0,
    under_review: 1,
    approved: 3,
    rejected: 3,
    disbursed: 4,
    active: 4,
    closed: 4,
  };

  const currentIndex = statusOrder[status] ?? 0;

  return steps.map((step, index) => ({
    ...step,
    status:
      status === 'rejected' && step.key === 'decision'
        ? 'failed'
        : index < currentIndex
          ? 'completed'
          : index === currentIndex
            ? 'in_progress'
            : 'pending',
    isCompleted: index < currentIndex || (status === 'disbursed' && index <= 4),
  }));
}

module.exports = {
  formatIndianCurrency,
  formatFundingText,
  calculateEmi,
  formatCorporateLoanCard,
  formatCorporateLoanDetail,
  mapApplicationStatusForCorporate,
  buildApplicationProgress,
  parseJsonArray,
  parseJsonObject,
};
