const path = require('path');
const db = require('../../../config/db');
const AppError = require('../../../shared/errors/AppError');
const loansService = require('./loans.service');
const corporateCardsService = require('./corporateCards.service');
const {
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
} = require('../../../shared/utils/orderFormatter');

const DEFAULT_REQUIRED_DOCS = [
  { key: 'gst_certificate', label: 'GST Certificate' },
  { key: 'bank_statement_6m', label: 'Bank Statement: Last 6 Months' },
];

async function loadCorporateByUserId(userId) {
  const corporate = await db('corporates')
    .where({ user_id: userId })
    .whereNull('deleted_at')
    .first();

  if (!corporate) {
    throw new AppError('Corporate profile not found', 404);
  }

  return corporate;
}

async function loadUserById(userId) {
  const user = await db('users').where({ id: userId }).whereNull('deleted_at').first();
  if (!user) throw new AppError('User not found', 404);
  return user;
}

function normalizeServiceType(value) {
  const v = String(value || '').trim().toLowerCase();
  if (!v || v === 'all') return null;
  if (v === 'loan' || v === 'loans') return 'loan';
  if (v === 'card' || v === 'cards' || v === 'corporate_card' || v === 'corporate_cards') {
    return 'corporate_card';
  }
  throw new AppError('serviceType must be loan, corporate_card, or all', 400);
}

function normalizeBucket(value) {
  const v = String(value || 'all').trim().toLowerCase();
  if (['all', 'active', 'action_required', 'completed'].includes(v)) return v;
  // aliases from older UI copy
  if (v === 'in_review' || v === 'pending') return STATUS_BUCKETS.ACTIVE;
  if (v === 'approved' || v === 'fulfilled' || v === 'assigned') return STATUS_BUCKETS.COMPLETED;
  return STATUS_BUCKETS.ALL;
}

function formatDocument(row, publicBaseUrl) {
  const relative = row.file_path || null;
  return {
    id: Number(row.id),
    documentKey: row.document_key,
    documentLabel: row.document_label,
    status: row.status,
    fileName: row.file_name || null,
    mimeType: row.mime_type || null,
    fileSize: row.file_size != null ? Number(row.file_size) : null,
    fileUrl:
      relative && publicBaseUrl
        ? `${publicBaseUrl.replace(/\/$/, '')}/${relative.replace(/^\//, '')}`
        : relative,
    uploadedAt: row.updated_at || row.created_at || null,
  };
}

async function listDocuments({ corporateId, applicationType, applicationId, publicBaseUrl }) {
  const rows = await db('order_application_documents')
    .where({
      corporate_id: corporateId,
      application_type: applicationType,
      application_id: applicationId,
    })
    .whereNull('deleted_at')
    .orderBy('id', 'asc');

  return rows.map((row) => formatDocument(row, publicBaseUrl));
}

async function ensureRequiredDocuments({
  corporateId,
  applicationType,
  applicationId,
  productDocuments,
  force = false,
}) {
  const existing = await db('order_application_documents')
    .where({
      corporate_id: corporateId,
      application_type: applicationType,
      application_id: applicationId,
    })
    .whereNull('deleted_at');

  if (existing.length && !force) {
    return existing;
  }

  let required = DEFAULT_REQUIRED_DOCS;
  const parsed = parseMaybeJson(productDocuments, null);
  if (Array.isArray(parsed) && parsed.length) {
    required = parsed.map((item, index) => {
      if (typeof item === 'string') {
        return {
          key: item
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, '_')
            .replace(/^_|_$/g, '')
            .slice(0, 80) || `doc_${index + 1}`,
          label: item,
        };
      }
      return {
        key: item.key || `doc_${index + 1}`,
        label: item.label || item.name || `Document ${index + 1}`,
      };
    });
  }

  for (const doc of required) {
    const found = existing.find((e) => e.document_key === doc.key);
    if (!found) {
      await db('order_application_documents').insert({
        corporate_id: corporateId,
        application_type: applicationType,
        application_id: applicationId,
        document_key: doc.key,
        document_label: doc.label,
        status: 'required',
        created_at: db.fn.now(),
        updated_at: db.fn.now(),
      });
    }
  }

  return db('order_application_documents')
    .where({
      corporate_id: corporateId,
      application_type: applicationType,
      application_id: applicationId,
    })
    .whereNull('deleted_at')
    .orderBy('id', 'asc');
}

async function fetchLoanRows(corporateId) {
  return db('loan_applications as la')
    .leftJoin('loans as l', 'l.id', 'la.loan_id')
    .where('la.corporate_id', corporateId)
    .whereNull('la.deleted_at')
    .select(
      'la.id',
      'la.loan_id',
      'la.reference_code',
      'la.status',
      'la.requested_amount',
      'la.requested_tenure',
      'la.approved_amount',
      'la.interest_rate',
      'la.emi_amount',
      'la.approved_at',
      'la.disbursed_at',
      'la.created_at',
      'la.updated_at',
      'la.meta',
      'l.company_name',
      'l.title',
      'l.logo_url',
      'l.processing_time',
      'l.max_funding',
      'l.funding_text',
      'l.documents_required'
    );
}

async function fetchCardRows(corporateId) {
  return db('corporate_card_applications as app')
    .leftJoin('corporate_cards as card', 'card.id', 'app.corporate_card_id')
    .where('app.corporate_id', corporateId)
    .whereNull('app.deleted_at')
    .select(
      'app.id',
      'app.corporate_card_id',
      'app.reference_code',
      'app.status',
      'app.eligibility_note',
      'app.rejection_reason',
      'app.reviewed_at',
      'app.assigned_at',
      'app.created_at',
      'app.updated_at',
      'app.meta',
      'card.bank',
      'card.subtitle',
      'card.credit_limit',
      'card.annual_fee',
      'card.logo_url',
      'card.card_image_url',
      'card.network',
      'card.employee_cards',
      'card.rewards',
      'card.lounge_access',
      'card.documents',
      'card.terms_url'
    );
}

async function getPendingDocKeys(corporateId) {
  const rows = await db('order_application_documents')
    .where({ corporate_id: corporateId, status: 'required' })
    .whereNull('deleted_at')
    .select('application_type', 'application_id');

  const set = new Set(rows.map((r) => `${r.application_type}:${r.application_id}`));
  return set;
}

async function getSummary({ userId }) {
  const corporate = await loadCorporateByUserId(userId);
  const [loans, cards] = await Promise.all([
    fetchLoanRows(corporate.id),
    fetchCardRows(corporate.id),
  ]);

  const summary = {
    all: 0,
    active: 0,
    actionRequired: 0,
    completed: 0,
    byServiceType: {
      loan: 0,
      corporate_card: 0,
    },
  };

  for (const row of loans) {
    summary.all += 1;
    summary.byServiceType.loan += 1;
    const bucket = loanBucket(row.status);
    if (bucket === STATUS_BUCKETS.ACTIVE) summary.active += 1;
    if (bucket === STATUS_BUCKETS.ACTION_REQUIRED) summary.actionRequired += 1;
    if (bucket === STATUS_BUCKETS.COMPLETED) summary.completed += 1;
  }

  for (const row of cards) {
    summary.all += 1;
    summary.byServiceType.corporate_card += 1;
    const bucket = cardBucket(row.status);
    if (bucket === STATUS_BUCKETS.ACTIVE) summary.active += 1;
    if (bucket === STATUS_BUCKETS.ACTION_REQUIRED) summary.actionRequired += 1;
    if (bucket === STATUS_BUCKETS.COMPLETED) summary.completed += 1;
  }

  return summary;
}

async function listOrders({ userId, query }) {
  const corporate = await loadCorporateByUserId(userId);
  const serviceType = normalizeServiceType(query.serviceType || query.type);
  const bucket = normalizeBucket(query.status || query.bucket);
  const search = String(query.search || '').trim().toLowerCase();
  const sort = String(query.sort || 'newest').trim().toLowerCase();
  const page = Math.max(Number(query.page || 1), 1);
  const limit = Math.min(Math.max(Number(query.limit || 20), 1), 100);
  const groupByDate = String(query.groupByDate || 'true').toLowerCase() !== 'false';

  const pendingDocs = await getPendingDocKeys(corporate.id);

  let items = [];

  if (!serviceType || serviceType === 'loan') {
    const loans = await fetchLoanRows(corporate.id);
    items = items.concat(
      loans.map((row) =>
        formatLoanOrderCard(row, {
          docsPending: pendingDocs.has(`loan:${row.id}`),
        })
      )
    );
  }

  if (!serviceType || serviceType === 'corporate_card') {
    const cards = await fetchCardRows(corporate.id);
    items = items.concat(
      cards.map((row) =>
        formatCardOrderCard(row, {
          docsPending: pendingDocs.has(`corporate_card:${row.id}`),
        })
      )
    );
  }

  if (bucket !== STATUS_BUCKETS.ALL) {
    items = items.filter((item) => item.statusBucket === bucket);
  }

  if (search) {
    items = items.filter((item) => {
      const hay = [
        item.providerName,
        item.title,
        item.subtitle,
        item.referenceCode,
        item.status,
        ...(item.attributes || []).map((a) => `${a.label} ${a.value}`),
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return hay.includes(search);
    });
  }

  items.sort((a, b) => {
    const da = new Date(a.appliedAt).getTime();
    const dbTime = new Date(b.appliedAt).getTime();
    return sort === 'oldest' ? da - dbTime : dbTime - da;
  });

  const summary = await getSummary({ userId });
  const total = items.length;
  const offset = (page - 1) * limit;
  const pageItems = items.slice(offset, offset + limit);

  return {
    summary,
    filters: {
      status: bucket,
      serviceType: serviceType || 'all',
      search: search || null,
      sort: sort === 'oldest' ? 'oldest' : 'newest',
    },
    serviceTypes: [
      { value: 'all', label: 'All' },
      { value: 'loan', label: 'Loan' },
      { value: 'corporate_card', label: 'Corporate Card' },
    ],
    statusFilters: [
      { value: 'all', label: 'All Applications' },
      { value: 'active', label: 'Active Applications' },
      { value: 'action_required', label: 'Action Required' },
      { value: 'completed', label: 'Completed' },
    ],
    items: pageItems,
    groups: groupByDate ? groupOrdersByDate(pageItems) : null,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(Math.ceil(total / limit), 1),
    },
    emptyState:
      total === 0
        ? {
            title: 'No Applications Yet',
            message: 'Explore Loans and Corporate Cards to submit your first application.',
            ctaLabel: 'Explore Services',
            ctaTargets: ['loans', 'corporate_cards'],
          }
        : null,
  };
}

async function getOrderByKey({ userId, orderKey, publicBaseUrl }) {
  const match = String(orderKey || '').match(/^(loan|corporate_card)-(\d+)$/i);
  if (!match) {
    throw new AppError('Invalid orderKey. Use loan-{id} or corporate_card-{id}', 400);
  }

  return getOrderDetail({
    userId,
    serviceType: match[1].toLowerCase(),
    applicationId: Number(match[2]),
    publicBaseUrl,
  });
}

async function getOrderDetail({ userId, serviceType, applicationId, publicBaseUrl }) {
  const corporate = await loadCorporateByUserId(userId);
  const user = await loadUserById(userId);
  const type = normalizeServiceType(serviceType);
  if (!type) throw new AppError('serviceType is required', 400);

  if (type === 'loan') {
    const row = await db('loan_applications as la')
      .leftJoin('loans as l', 'l.id', 'la.loan_id')
      .where('la.id', applicationId)
      .where('la.corporate_id', corporate.id)
      .whereNull('la.deleted_at')
      .select(
        'la.*',
        'l.company_name',
        'l.title',
        'l.logo_url',
        'l.processing_time',
        'l.max_funding',
        'l.funding_text',
        'l.documents_required',
        'l.interest_rate as loan_interest_rate'
      )
      .first();

    if (!row) throw new AppError('Order not found', 404);

    if (row.status === 'under_review') {
      await ensureRequiredDocuments({
        corporateId: corporate.id,
        applicationType: 'loan',
        applicationId: row.id,
        productDocuments: row.documents_required,
      });
    }

    const documents = await listDocuments({
      corporateId: corporate.id,
      applicationType: 'loan',
      applicationId: row.id,
      publicBaseUrl,
    });

    return formatLoanOrderDetail(row, user, corporate, documents);
  }

  const row = await db('corporate_card_applications as app')
    .leftJoin('corporate_cards as card', 'card.id', 'app.corporate_card_id')
    .where('app.id', applicationId)
    .where('app.corporate_id', corporate.id)
    .whereNull('app.deleted_at')
    .select(
      'app.*',
      'card.bank',
      'card.subtitle',
      'card.credit_limit',
      'card.annual_fee',
      'card.logo_url',
      'card.card_image_url',
      'card.network',
      'card.employee_cards',
      'card.rewards',
      'card.lounge_access',
      'card.documents',
      'card.terms_url'
    )
    .first();

  if (!row) throw new AppError('Order not found', 404);

  if (row.status === 'under_review') {
    await ensureRequiredDocuments({
      corporateId: corporate.id,
      applicationType: 'corporate_card',
      applicationId: row.id,
      productDocuments: row.documents,
    });
  }

  const documents = await listDocuments({
    corporateId: corporate.id,
    applicationType: 'corporate_card',
    applicationId: row.id,
    publicBaseUrl,
  });

  return formatCardOrderDetail(row, user, corporate, documents);
}

async function listOrderDocuments({ userId, serviceType, applicationId, publicBaseUrl }) {
  const detail = await getOrderDetail({
    userId,
    serviceType,
    applicationId,
    publicBaseUrl,
  });
  return detail.documents;
}

async function uploadOrderDocument({
  userId,
  serviceType,
  applicationId,
  documentKey,
  file,
  publicBaseUrl,
}) {
  if (!file) throw new AppError('PDF file is required', 400);
  if (!documentKey) throw new AppError('documentKey is required', 400);

  const corporate = await loadCorporateByUserId(userId);
  const type = normalizeServiceType(serviceType);
  if (!type) throw new AppError('serviceType is required', 400);

  // Ensure order belongs to corporate
  await getOrderDetail({ userId, serviceType: type, applicationId, publicBaseUrl });

  let doc = await db('order_application_documents')
    .where({
      corporate_id: corporate.id,
      application_type: type,
      application_id: applicationId,
      document_key: documentKey,
    })
    .whereNull('deleted_at')
    .first();

  if (!doc) {
    await db('order_application_documents').insert({
      corporate_id: corporate.id,
      application_type: type,
      application_id: applicationId,
      document_key: documentKey,
      document_label: documentKey.replace(/_/g, ' '),
      status: 'required',
      created_at: db.fn.now(),
      updated_at: db.fn.now(),
    });
    doc = await db('order_application_documents')
      .where({
        corporate_id: corporate.id,
        application_type: type,
        application_id: applicationId,
        document_key: documentKey,
      })
      .whereNull('deleted_at')
      .first();
  }

  const relativePath = path
    .join('uploads', 'order-documents', file.filename)
    .replace(/\\/g, '/');

  await db('order_application_documents')
    .where({ id: doc.id })
    .update({
      file_name: file.originalname || file.filename,
      file_path: relativePath,
      mime_type: file.mimetype,
      file_size: file.size,
      status: 'uploaded',
      uploaded_by: userId,
      updated_at: db.fn.now(),
    });

  const updated = await db('order_application_documents').where({ id: doc.id }).first();
  return formatDocument(updated, publicBaseUrl);
}

async function submitOrderDocuments({ userId, serviceType, applicationId, publicBaseUrl }) {
  const corporate = await loadCorporateByUserId(userId);
  const type = normalizeServiceType(serviceType);
  if (!type) throw new AppError('serviceType is required', 400);

  await getOrderDetail({ userId, serviceType: type, applicationId, publicBaseUrl });

  const docs = await db('order_application_documents')
    .where({
      corporate_id: corporate.id,
      application_type: type,
      application_id: applicationId,
    })
    .whereNull('deleted_at');

  if (!docs.length) {
    throw new AppError('No documents found for this order', 400);
  }

  const missing = docs.filter((d) => d.status === 'required' || !d.file_path);
  if (missing.length) {
    throw new AppError('Upload all required documents before submitting', 400);
  }

  await db('order_application_documents')
    .where({
      corporate_id: corporate.id,
      application_type: type,
      application_id: applicationId,
    })
    .whereNull('deleted_at')
    .update({
      status: 'submitted',
      updated_at: db.fn.now(),
    });

  return {
    submitted: true,
    message: 'Documents Uploaded',
    documents: await listDocuments({
      corporateId: corporate.id,
      applicationType: type,
      applicationId,
      publicBaseUrl,
    }),
  };
}

async function cancelOrder({ userId, orderKey, serviceType, applicationId, payload = {}, context }) {
  let type = serviceType;
  let id = applicationId;

  if (orderKey) {
    const match = String(orderKey).match(/^(loan|corporate_card)-(\d+)$/i);
    if (!match) {
      throw new AppError('Invalid orderKey. Use loan-{id} or corporate_card-{id}', 400);
    }
    type = match[1].toLowerCase();
    id = Number(match[2]);
  }

  type = normalizeServiceType(type);
  if (!type) {
    throw new AppError('orderKey or serviceType is required', 400);
  }

  if (type === 'loan') {
    return loansService.cancelApplication({
      userId,
      applicationId: id,
      payload,
      context,
    });
  }

  return corporateCardsService.cancelApplication({
    userId,
    applicationId: id,
    payload,
    context,
  });
}

module.exports = {
  SERVICE_TYPES,
  getSummary,
  listOrders,
  getOrderByKey,
  getOrderDetail,
  cancelOrder,
  listOrderDocuments,
  uploadOrderDocument,
  submitOrderDocuments,
};
