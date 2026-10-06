const db = require('../../../config/db');
const AppError = require('../../../shared/errors/AppError');
const { resolvePublicUploadUrl } = require('../../../shared/middlewares/upload.middleware');
const {
  INSTRUMENT_TYPES,
  INSTRUMENT_CLASSES,
} = require('../../corporate/constants/onboardingSteps');
const {
  businessVerifiedSelectSql,
  isBusinessVerified,
} = require('../../corporate/utils/discoverableBusinessFilter');

const MANAGED_BY_LABEL = 'Managed & verified by Nivmak Money';
const VERIFICATION_IN_PROGRESS = 'Verification in progress';
const VERIFICATION_NOTE =
  'Our team is verifying your investment documents. This usually takes 2–3 working days.';

const HOLDING_TYPE_LABELS = {
  share_holding: 'Share Holding',
  shareholding: 'Share Holding',
  esop: 'ESOP',
  startup_investment: 'Startup Investment',
  startup: 'Startup Investment',
};

const ANNOUNCEMENT_CATEGORIES = {
  business_update: 'Business Update',
  financial_update: 'Financial Update',
  product_launch: 'Product Launch',
  award_recognition: 'Award & Recognition',
  others: 'Others',
};

function money(value) {
  return Number(Number(value || 0).toFixed(2));
}

function toNumber(value) {
  if (value === null || value === undefined || value === '') return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

function parseMeta(value) {
  if (!value) return {};
  if (typeof value === 'object') return value;
  try {
    const parsed = JSON.parse(value);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function textOrNull(value) {
  const text = value == null ? '' : String(value).trim();
  return text || null;
}

function pnlPercent(pnl, invested) {
  if (!invested) return 0;
  return Number(((pnl / invested) * 100).toFixed(2));
}

function formatDateLabel(value) {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'Asia/Kolkata',
  }).format(date);
}

function formatTimeLabel(value) {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;

  const timeZone = 'Asia/Kolkata';
  const time = new Intl.DateTimeFormat('en-US', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
    timeZone,
  }).format(date);
  const dayKey = (input) =>
    new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(input);

  const target = dayKey(date);
  const today = dayKey(new Date());
  const yesterday = dayKey(new Date(Date.now() - 24 * 60 * 60 * 1000));
  if (target === today) return `Today at ${time}`;
  if (target === yesterday) return `Yesterday at ${time}`;

  return `${formatDateLabel(date)} at ${time}`;
}

function attachmentKind(mimeType, fileName) {
  const mime = String(mimeType || '').toLowerCase();
  const ext = String(fileName || '')
    .split('.')
    .pop()
    .toLowerCase();
  if (mime.startsWith('image/') || ['jpg', 'jpeg', 'png', 'webp', 'gif'].includes(ext)) {
    return 'image';
  }
  if (mime.startsWith('video/') || ['mp4', 'mov', 'webm'].includes(ext)) {
    return 'video';
  }
  if (mime === 'application/pdf' || ext === 'pdf') return 'pdf';
  return 'document';
}

function holdingAmounts(row) {
  const quantity = toNumber(row.shares_held) || 0;
  const faceValue = toNumber(row.face_value_per_share);
  const paidUp = toNumber(row.total_paid_up_value);
  const investment = toNumber(row.investment_amount);
  const investedRaw =
    paidUp ?? investment ?? (faceValue !== null ? quantity * faceValue : 0);
  const invested = money(investedRaw);
  const currentPerShare = toNumber(row.current_value_per_share);
  const marketValue = toNumber(row.total_current_market_value);
  const currentValue = money(
    marketValue ?? (currentPerShare !== null ? quantity * currentPerShare : invested)
  );
  const averagePrice = quantity > 0 ? money(invested / quantity) : money(faceValue || 0);
  const pnl = money(currentValue - invested);

  return {
    quantity,
    invested,
    currentValue,
    averagePrice,
    pnl,
    pnlPercent: pnlPercent(pnl, invested),
  };
}

function resolveHoldingType(row, meta) {
  const fromMeta = String(meta.holdingType || meta.holding_type || '')
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, '_');
  if (fromMeta && HOLDING_TYPE_LABELS[fromMeta]) {
    return { holdingType: fromMeta, holdingTypeLabel: HOLDING_TYPE_LABELS[fromMeta] };
  }

  const instrumentClass = textOrNull(row.instrument_class);
  const instrumentType = textOrNull(row.instrument_type);
  const classItem = INSTRUMENT_CLASSES.find((item) => item.key === instrumentClass);
  const typeItem = INSTRUMENT_TYPES.find((item) => item.key === instrumentType);

  if (classItem) {
    return {
      holdingType: classItem.key,
      holdingTypeLabel: classItem.key === 'equity_shares' ? 'Share Holding' : classItem.label,
    };
  }
  if (typeItem) {
    return {
      holdingType: typeItem.key,
      holdingTypeLabel: typeItem.key === 'equity' ? 'Share Holding' : typeItem.label,
    };
  }
  return { holdingType: 'share_holding', holdingTypeLabel: 'Share Holding' };
}

function formatAnnouncement(row, attachments, req) {
  const files = (attachments || []).map((file) => ({
    id: Number(file.id),
    type: attachmentKind(file.mime_type, file.file_name),
    fileName: file.file_name,
    title: file.title || null,
    mimeType: file.mime_type || null,
    size: file.file_size == null ? null : Number(file.file_size),
    url: resolvePublicUploadUrl(file.file_url, req) || file.file_url,
  }));
  const publishedAt = row.published_at || row.created_at || null;

  return {
    id: Number(row.id),
    title: row.title,
    category: row.category,
    categoryLabel: ANNOUNCEMENT_CATEGORIES[row.category] || row.category,
    description: row.description || '',
    youtubeUrl: row.youtube_url || null,
    publishedAt,
    timeLabel: formatTimeLabel(publishedAt),
    attachments: files,
  };
}

function formatHoldingCard(row, announcement, req) {
  const meta = parseMeta(row.meta);
  const amounts = holdingAmounts(row);
  const type = resolveHoldingType(row, meta);
  const verified = isBusinessVerified(row);
  const latestAnnouncement = announcement
    ? {
        id: Number(announcement.id),
        title: announcement.title,
        description: announcement.description || '',
        publishedAt: announcement.published_at || announcement.created_at || null,
      }
    : null;

  return {
    id: Number(row.id),
    corporateId: Number(row.corporate_id),
    companyName: row.company_name,
    logoUrl: resolvePublicUploadUrl(row.logo_url, req),
    holdingType: type.holdingType,
    holdingTypeLabel: type.holdingTypeLabel,
    quantity: amounts.quantity,
    invested: amounts.invested,
    currentValue: amounts.currentValue,
    averagePrice: amounts.averagePrice,
    pnl: amounts.pnl,
    pnlPercent: amounts.pnlPercent,
    lastUpdated: row.updated_at || null,
    lastUpdatedLabel: formatDateLabel(row.updated_at),
    verified,
    verificationLabel: verified ? 'Verified' : 'Under Review',
    verificationMessage: verified ? null : VERIFICATION_IN_PROGRESS,
    hasLatestAnnouncement: Boolean(latestAnnouncement),
    latestAnnouncement,
  };
}

async function requireInvestor(userId) {
  const investor = await db('investors')
    .where({ user_id: userId })
    .whereNull('deleted_at')
    .first();

  if (!investor) {
    throw new AppError('Investor profile not found', 404);
  }

  return investor;
}

function holdingsQuery(userId) {
  return db('corporate_investors as ci')
    .innerJoin('investors as i', 'i.id', 'ci.investor_id')
    .innerJoin('corporates as c', 'c.id', 'ci.corporate_id')
    .where('i.user_id', userId)
    .whereNull('i.deleted_at')
    .whereNull('ci.deleted_at')
    .whereNull('c.deleted_at')
    .where('ci.status', 'active')
    .select(
      'ci.id',
      'ci.corporate_id',
      'ci.shares_held',
      'ci.investment_amount',
      'ci.instrument_type',
      'ci.instrument_class',
      'ci.face_value_per_share',
      'ci.total_paid_up_value',
      'ci.current_value_per_share',
      'ci.total_current_market_value',
      'ci.meta',
      'ci.updated_at',
      'c.company_name',
      'c.logo_url',
      'c.description',
      'c.kyc_status',
      'c.is_profile_verified',
      db.raw(`${businessVerifiedSelectSql('c')} as verified`)
    );
}

async function loadPublishedAnnouncements(corporateIds) {
  const grouped = new Map();
  if (!corporateIds.length) return grouped;

  const rows = await db('corporate_announcements')
    .whereIn('corporate_id', corporateIds)
    .where({ status: 'published' })
    .whereNull('deleted_at')
    .orderBy('published_at', 'desc')
    .orderBy('id', 'desc');

  for (const row of rows) {
    const key = Number(row.corporate_id);
    if (!grouped.has(key)) grouped.set(key, []);
    grouped.get(key).push(row);
  }
  return grouped;
}

async function loadAttachments(announcementIds) {
  const grouped = new Map();
  if (!announcementIds.length) return grouped;

  const rows = await db('corporate_announcement_attachments')
    .whereIn('announcement_id', announcementIds)
    .orderBy('display_order', 'asc')
    .orderBy('id', 'asc');

  for (const row of rows) {
    const key = Number(row.announcement_id);
    if (!grouped.has(key)) grouped.set(key, []);
    grouped.get(key).push(row);
  }
  return grouped;
}

const SAMPLE_ANNOUNCEMENT = {
  id: 9101,
  title: 'The Nifty 50 plunged to 23,775 level, halting a 5-day winning streak',
  description:
    'The Nifty 50 plunged to 23,775 level, halting a 5-day winning streak, as global cues turned weak and investors booked profits.',
  publishedAt: '2026-10-18T09:30:00.000Z',
};

const SAMPLE_HOLDINGS = [
  {
    id: 9001,
    corporateId: 9001,
    companyName: 'ABC Pvt Ltd',
    holdingType: 'share_holding',
    holdingTypeLabel: 'Share Holding',
    quantity: 1000,
    invested: 50000,
    currentValue: 70000,
    averagePrice: 50,
    pnl: 20000,
    pnlPercent: 40,
    lastUpdated: '2026-10-12T00:00:00.000Z',
    verified: true,
    announcement: null,
    overview: {
      investmentType: 'equity',
      investmentTypeLabel: 'Equity',
      instrumentClass: 'equity_shares',
      instrumentClassLabel: 'Equity Shares',
      entryRound: null,
      investmentDate: '2024-03-15',
    },
    about: 'ABC Pvt Ltd is a privately held company in the investor shareholder register.',
  },
  {
    id: 9002,
    corporateId: 9002,
    companyName: 'XYZ Ltd',
    holdingType: 'esop',
    holdingTypeLabel: 'ESOP',
    quantity: 500,
    invested: 20000,
    currentValue: 35000,
    averagePrice: 40,
    pnl: 15000,
    pnlPercent: 75,
    lastUpdated: '2026-10-10T00:00:00.000Z',
    verified: true,
    announcement: SAMPLE_ANNOUNCEMENT,
    overview: {
      investmentType: 'equity',
      investmentTypeLabel: 'Equity',
      instrumentClass: 'esop',
      instrumentClassLabel: 'ESOP',
      entryRound: null,
      investmentDate: '2023-06-01',
    },
    about: 'XYZ Ltd granted these shares under its employee stock option plan.',
  },
  {
    id: 9003,
    corporateId: 9003,
    companyName: 'PQR Technologies',
    holdingType: 'startup_investment',
    holdingTypeLabel: 'Startup Investment',
    quantity: 100,
    invested: 50000,
    currentValue: 53500,
    averagePrice: 500,
    pnl: 3500,
    pnlPercent: 7,
    lastUpdated: '2026-10-19T00:00:00.000Z',
    verified: false,
    announcement: null,
    detailAnnouncement: SAMPLE_ANNOUNCEMENT,
    overview: {
      investmentType: 'startup_investment',
      investmentTypeLabel: 'Startup Investment',
      instrumentClass: null,
      instrumentClassLabel: null,
      entryRound: 'Seed',
      investmentDate: '2023-01-12',
    },
    about:
      'PQR Technologies builds software for private-market investors. This sample holding is shown until a company maps you on its shareholder list.',
    strengths: [
      'Growing private-market investor base',
      'Recurring revenue from portfolio companies',
    ],
    weaknesses: [
      'Early-stage valuation can change between funding rounds',
      'Limited public financial disclosure',
    ],
    directors: [
      { id: 1, name: 'Ashishkumar Chauhan', designation: 'Managing Director & CEO' },
      { id: 2, name: 'S Sudarshan', designation: 'Public Interest Director' },
    ],
    documents: [
      { id: 1, financialYear: '2025', label: 'FY2025', fileName: 'FY2025.pdf', fileUrl: null },
      { id: 2, financialYear: '2024', label: 'FY2024', fileName: 'FY2024.pdf', fileUrl: null },
      { id: 3, financialYear: '2023', label: 'FY2023', fileName: 'FY2023.pdf', fileUrl: null },
    ],
  },
];

function sampleCard(holding) {
  return {
    id: holding.id,
    corporateId: holding.corporateId,
    companyName: holding.companyName,
    logoUrl: null,
    holdingType: holding.holdingType,
    holdingTypeLabel: holding.holdingTypeLabel,
    quantity: holding.quantity,
    invested: holding.invested,
    currentValue: holding.currentValue,
    averagePrice: holding.averagePrice,
    pnl: holding.pnl,
    pnlPercent: holding.pnlPercent,
    lastUpdated: holding.lastUpdated,
    lastUpdatedLabel: formatDateLabel(holding.lastUpdated),
    verified: holding.verified,
    verificationLabel: holding.verified ? 'Verified' : 'Under Review',
    verificationMessage: holding.verified ? null : VERIFICATION_IN_PROGRESS,
    hasLatestAnnouncement: Boolean(holding.announcement),
    latestAnnouncement: holding.announcement,
  };
}

function sampleAnnouncement(announcement) {
  if (!announcement) return [];
  return [
    {
      ...announcement,
      category: 'business_update',
      categoryLabel: 'Business Update',
      youtubeUrl: null,
      timeLabel: formatTimeLabel(announcement.publishedAt),
      attachments: [],
    },
  ];
}

function buildSampleList() {
  const holdings = SAMPLE_HOLDINGS.map(sampleCard);
  const summary = holdings.reduce(
    (totals, holding) => {
      totals.invested = money(totals.invested + holding.invested);
      totals.currentPrice = money(totals.currentPrice + holding.currentValue);
      totals.pnl = money(totals.pnl + holding.pnl);
      return totals;
    },
    { invested: 0, currentPrice: 0, pnl: 0 }
  );

  return {
    tab: 'private_holdings',
    sample: true,
    managedByLabel: MANAGED_BY_LABEL,
    summary: {
      ...summary,
      pnlPercent: pnlPercent(summary.pnl, summary.invested),
    },
    holdings,
  };
}

function buildSampleDetail(holdingId) {
  const holding = SAMPLE_HOLDINGS.find((item) => item.id === Number(holdingId));
  if (!holding) return null;

  const announcement = holding.detailAnnouncement || holding.announcement;

  return {
    id: holding.id,
    corporateId: holding.corporateId,
    companyName: holding.companyName,
    logoUrl: null,
    holdingType: holding.holdingType,
    holdingTypeLabel: holding.holdingTypeLabel,
    verified: holding.verified,
    verificationLabel: holding.verified ? 'Verified' : 'Under Review',
    verificationMessage: holding.verified ? null : VERIFICATION_IN_PROGRESS,
    verificationNote: holding.verified ? null : VERIFICATION_NOTE,
    quantity: holding.quantity,
    invested: holding.invested,
    estimatedValue: holding.currentValue,
    currentValue: holding.currentValue,
    averagePrice: holding.averagePrice,
    pnl: holding.pnl,
    pnlPercent: holding.pnlPercent,
    valuationUpdatedAt: holding.lastUpdated,
    valuationUpdatedLabel: formatDateLabel(holding.lastUpdated),
    latestAnnouncements: sampleAnnouncement(announcement),
    overview: holding.overview,
    about: holding.about,
    strengths: holding.strengths || [],
    weaknesses: holding.weaknesses || [],
    directors: holding.directors || [],
    documents: holding.documents || [],
    sample: true,
  };
}

async function listPrivateHoldings({ userId, req = null }) {
  await requireInvestor(userId);

  const rows = await holdingsQuery(userId).orderBy('c.company_name', 'asc').orderBy('ci.id', 'asc');
  const announcements = await loadPublishedAnnouncements(rows.map((row) => row.corporate_id));
  const holdings = rows.map((row) => {
    const latest = (announcements.get(Number(row.corporate_id)) || [])[0] || null;
    return formatHoldingCard(row, latest, req);
  });

  if (!holdings.length) {
    return buildSampleList();
  }

  const summary = holdings.reduce(
    (totals, holding) => {
      totals.invested = money(totals.invested + holding.invested);
      totals.currentPrice = money(totals.currentPrice + holding.currentValue);
      totals.pnl = money(totals.pnl + holding.pnl);
      return totals;
    },
    { invested: 0, currentPrice: 0, pnl: 0 }
  );

  return {
    tab: 'private_holdings',
    managedByLabel: MANAGED_BY_LABEL,
    summary: {
      ...summary,
      pnlPercent: pnlPercent(summary.pnl, summary.invested),
    },
    holdings,
  };
}

async function getPrivateHolding({ userId, holdingId, req = null }) {
  await requireInvestor(userId);

  const id = Number(holdingId);
  if (!Number.isInteger(id) || id <= 0) {
    throw new AppError('Valid holding id is required', 400);
  }

  const row = await holdingsQuery(userId).where('ci.id', id).first();
  if (!row) {
    const mappedCount = await holdingsQuery(userId).clearSelect().count({ count: '*' }).first();
    if (Number(mappedCount?.count || 0) === 0) {
      const sample = buildSampleDetail(id);
      if (sample) return sample;
    }
    throw new AppError('Private holding not found', 404);
  }

  const meta = parseMeta(row.meta);
  const amounts = holdingAmounts(row);
  const type = resolveHoldingType(row, meta);
  const verified = isBusinessVerified(row);
  const instrumentType = INSTRUMENT_TYPES.find((item) => item.key === row.instrument_type) || null;
  const instrumentClass = INSTRUMENT_CLASSES.find((item) => item.key === row.instrument_class) || null;
  const valuationUpdatedAt = meta.valuationUpdatedAt || meta.valuation_updated_at || row.updated_at || null;

  const [announcementRows, directors, documents] = await Promise.all([
    db('corporate_announcements')
      .where({ corporate_id: row.corporate_id, status: 'published' })
      .whereNull('deleted_at')
      .orderBy('published_at', 'desc')
      .orderBy('id', 'desc'),
    db('corporate_directors')
      .where({ corporate_id: row.corporate_id })
      .whereNull('deleted_at')
      .orderBy('id', 'asc')
      .select('id', 'full_name', 'designation'),
    db('corporate_financials')
      .where({ corporate_id: row.corporate_id, document_type: 'annual_report' })
      .whereNull('deleted_at')
      .whereNotNull('document_url')
      .orderBy('financial_year', 'desc')
      .orderBy('id', 'desc')
      .select('id', 'financial_year', 'file_name', 'document_url'),
  ]);

  const attachments = await loadAttachments(announcementRows.map((item) => item.id));
  const latestAnnouncements = announcementRows.map((item) =>
    formatAnnouncement(item, attachments.get(Number(item.id)) || [], req)
  );

  return {
    id: Number(row.id),
    corporateId: Number(row.corporate_id),
    companyName: row.company_name,
    logoUrl: resolvePublicUploadUrl(row.logo_url, req),
    holdingType: type.holdingType,
    holdingTypeLabel: type.holdingTypeLabel,
    verified,
    verificationLabel: verified ? 'Verified' : 'Under Review',
    verificationMessage: verified ? null : VERIFICATION_IN_PROGRESS,
    verificationNote: verified ? null : VERIFICATION_NOTE,
    quantity: amounts.quantity,
    invested: amounts.invested,
    estimatedValue: amounts.currentValue,
    currentValue: amounts.currentValue,
    averagePrice: amounts.averagePrice,
    pnl: amounts.pnl,
    pnlPercent: amounts.pnlPercent,
    valuationUpdatedAt,
    valuationUpdatedLabel: formatDateLabel(valuationUpdatedAt),
    latestAnnouncements,
    overview: {
      investmentType: instrumentType?.key || row.instrument_type || null,
      investmentTypeLabel: instrumentType?.label || null,
      instrumentClass: instrumentClass?.key || row.instrument_class || null,
      instrumentClassLabel: instrumentClass?.label || null,
      entryRound: textOrNull(meta.entryRound || meta.entry_round),
      investmentDate: textOrNull(meta.investmentDate || meta.investment_date),
    },
    about: textOrNull(row.description),
    directors: directors.map((director) => ({
      id: Number(director.id),
      name: director.full_name,
      designation: director.designation || null,
    })),
    documents: documents.map((document) => ({
      id: Number(document.id),
      financialYear: document.financial_year,
      label: document.financial_year ? `FY ${document.financial_year}` : 'Annual Report',
      fileName: document.file_name || null,
      fileUrl: resolvePublicUploadUrl(document.document_url, req) || document.document_url,
    })),
  };
}

module.exports = {
  listPrivateHoldings,
  getPrivateHolding,
};
