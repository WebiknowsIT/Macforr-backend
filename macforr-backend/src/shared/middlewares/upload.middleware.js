const fs = require('fs');
const path = require('path');
const multer = require('multer');
const { imageSize } = require('image-size');
const AppError = require('../errors/AppError');

const UPLOAD_ROOT = path.join(__dirname, '..', '..', '..', 'uploads');
const CORPORATE_CARDS_DIR = path.join(UPLOAD_ROOT, 'corporate-cards');
const ORDER_DOCUMENTS_DIR = path.join(UPLOAD_ROOT, 'order-documents');
const CORPORATE_PROFILE_DOCS_DIR = path.join(UPLOAD_ROOT, 'corporate-profile-docs');
const ONBOARDING_SIGNATURES_DIR = path.join(UPLOAD_ROOT, 'onboarding-signatures');
const ONBOARDING_DOCUMENTS_DIR = path.join(UPLOAD_ROOT, 'onboarding-documents');
const ONBOARDING_PROFILE_DIR = path.join(UPLOAD_ROOT, 'onboarding-profile');
const ONBOARDING_FINANCIALS_DIR = path.join(UPLOAD_ROOT, 'onboarding-financials');
const ONBOARDING_DEBT_DIR = path.join(UPLOAD_ROOT, 'onboarding-debt');
const LOANS_DIR = path.join(UPLOAD_ROOT, 'loans');
const CORPORATES_DIR = path.join(UPLOAD_ROOT, 'corporates');
const INVESTORS_DIR = path.join(UPLOAD_ROOT, 'investors');
const INVESTOR_KYC_CML_DIR = path.join(UPLOAD_ROOT, 'investor-kyc-cml');
const INVESTOR_KYC_COI_DIR = path.join(UPLOAD_ROOT, 'investor-kyc-coi');
const NETWORKING_REELS_DIR = path.join(UPLOAD_ROOT, 'networking-reels');
const COMMUNITY_ATTACHMENTS_DIR = path.join(UPLOAD_ROOT, 'community-attachments');
const COMMUNITY_IMAGES_DIR = path.join(UPLOAD_ROOT, 'community-images');
const CORPORATE_ANNOUNCEMENTS_DIR = path.join(UPLOAD_ROOT, 'corporate-announcements');

/** Shared logo / profile image limits (loans, corporates, investors) */
const LOAN_LOGO_MAX_BYTES = 2 * 1024 * 1024; // 2MB
const LOAN_LOGO_MAX_WIDTH = 1024;
const LOAN_LOGO_MAX_HEIGHT = 1024;
const LOAN_LOGO_MIN_WIDTH = 64;
const LOAN_LOGO_MIN_HEIGHT = 64;
const PROFILE_LOGO_MAX_BYTES = LOAN_LOGO_MAX_BYTES;
const PROFILE_LOGO_MAX_WIDTH = LOAN_LOGO_MAX_WIDTH;
const PROFILE_LOGO_MAX_HEIGHT = LOAN_LOGO_MAX_HEIGHT;
const PROFILE_LOGO_MIN_WIDTH = LOAN_LOGO_MIN_WIDTH;
const PROFILE_LOGO_MIN_HEIGHT = LOAN_LOGO_MIN_HEIGHT;

function ensureUploadDirs() {
  [
    UPLOAD_ROOT,
    CORPORATE_CARDS_DIR,
    ORDER_DOCUMENTS_DIR,
    CORPORATE_PROFILE_DOCS_DIR,
    ONBOARDING_SIGNATURES_DIR,
    ONBOARDING_DOCUMENTS_DIR,
    ONBOARDING_PROFILE_DIR,
    ONBOARDING_FINANCIALS_DIR,
    ONBOARDING_DEBT_DIR,
    LOANS_DIR,
    CORPORATES_DIR,
    INVESTORS_DIR,
    INVESTOR_KYC_CML_DIR,
    INVESTOR_KYC_COI_DIR,
    NETWORKING_REELS_DIR,
    COMMUNITY_ATTACHMENTS_DIR,
    COMMUNITY_IMAGES_DIR,
    CORPORATE_ANNOUNCEMENTS_DIR,
  ].forEach((dir) => {
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
  });
}

ensureUploadDirs();

const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/svg+xml',
]);

const LOAN_LOGO_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
]);

const ALLOWED_PDF_MIME_TYPES = new Set(['application/pdf']);

const storage = multer.diskStorage({
  destination(_req, _file, cb) {
    ensureUploadDirs();
    cb(null, CORPORATE_CARDS_DIR);
  },
  filename(_req, file, cb) {
    const ext = path.extname(file.originalname || '').toLowerCase() || '.png';
    const safeExt = /^\.(jpe?g|png|webp|gif|svg)$/i.test(ext) ? ext : '.png';
    const unique = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
    cb(null, `${unique}${safeExt}`);
  },
});

function fileFilter(_req, file, cb) {
  if (!ALLOWED_MIME_TYPES.has(file.mimetype)) {
    cb(new AppError('Only image files are allowed (jpg, png, webp, gif, svg).', 400));
    return;
  }
  cb(null, true);
}

const uploadCorporateCardImage = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: 5 * 1024 * 1024, // 5MB
  },
}).single('file');

const orderDocStorage = multer.diskStorage({
  destination(_req, _file, cb) {
    ensureUploadDirs();
    cb(null, ORDER_DOCUMENTS_DIR);
  },
  filename(_req, file, cb) {
    const unique = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
    cb(null, `${unique}.pdf`);
  },
});

function pdfFileFilter(_req, file, cb) {
  if (!ALLOWED_PDF_MIME_TYPES.has(file.mimetype)) {
    cb(new AppError('Only PDF files are allowed.', 400));
    return;
  }
  cb(null, true);
}

const uploadOrderDocumentPdf = multer({
  storage: orderDocStorage,
  fileFilter: pdfFileFilter,
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB
  },
}).single('file');

const profileDocStorage = multer.diskStorage({
  destination(_req, _file, cb) {
    ensureUploadDirs();
    cb(null, CORPORATE_PROFILE_DOCS_DIR);
  },
  filename(_req, file, cb) {
    const unique = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
    cb(null, `${unique}.pdf`);
  },
});

const uploadCorporateProfileDocumentPdf = multer({
  storage: profileDocStorage,
  fileFilter: pdfFileFilter,
  limits: {
    fileSize: 10 * 1024 * 1024,
  },
}).single('file');

const SIGNATURE_MIME_TYPES = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp']);

const signatureStorage = multer.diskStorage({
  destination(_req, _file, cb) {
    ensureUploadDirs();
    cb(null, ONBOARDING_SIGNATURES_DIR);
  },
  filename(_req, file, cb) {
    const ext = path.extname(file.originalname || '').toLowerCase() || '.png';
    const safeExt = /^\.(jpe?g|png|webp)$/i.test(ext) ? ext : '.png';
    const unique = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
    cb(null, `${unique}${safeExt}`);
  },
});

function signatureFileFilter(_req, file, cb) {
  if (!SIGNATURE_MIME_TYPES.has(file.mimetype)) {
    cb(new AppError('Signature must be a JPEG, PNG, or WebP image.', 400));
    return;
  }
  cb(null, true);
}

const uploadOnboardingSignatureImage = multer({
  storage: signatureStorage,
  fileFilter: signatureFileFilter,
  limits: {
    fileSize: 5 * 1024 * 1024,
  },
}).single('file');

function handleMulterUpload(upload, sizeMessage) {
  return (req, res, next) => {
    upload(req, res, (error) => {
      if (!error) {
        return next();
      }

      if (error.code === 'LIMIT_FILE_SIZE') {
        return res.status(400).json({
          success: false,
          message: sizeMessage,
        });
      }

      return res.status(error.statusCode || 400).json({
        success: false,
        message: error.message || 'Unable to upload file.',
      });
    });
  };
}

function buildOnboardingSignatureUrl(_req, filename) {
  return `/uploads/onboarding-signatures/${filename}`;
}

function extractOnboardingSignatureFilename(fileUrl) {
  if (!fileUrl || typeof fileUrl !== 'string') return null;

  const marker = '/uploads/onboarding-signatures/';
  const index = fileUrl.indexOf(marker);
  if (index === -1) return null;

  const filename = fileUrl.slice(index + marker.length).split('?')[0].split('#')[0];
  if (
    !filename ||
    filename.includes('..') ||
    filename.includes('/') ||
    filename.includes('\\')
  ) {
    return null;
  }

  return filename;
}

function deleteLocalOnboardingSignature(fileUrl) {
  const filename = extractOnboardingSignatureFilename(fileUrl);
  if (!filename) return false;

  const absolutePath = path.join(ONBOARDING_SIGNATURES_DIR, filename);
  if (!fs.existsSync(absolutePath)) return false;

  try {
    fs.unlinkSync(absolutePath);
    return true;
  } catch {
    return false;
  }
}

const ORG_DOC_MIME_TYPES = new Set([
  'application/pdf',
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
]);

const orgDocStorage = multer.diskStorage({
  destination(_req, _file, cb) {
    ensureUploadDirs();
    cb(null, ONBOARDING_DOCUMENTS_DIR);
  },
  filename(_req, file, cb) {
    const ext = path.extname(file.originalname || '').toLowerCase() || '.pdf';
    const safeExt = /^\.(pdf|jpe?g|png|webp)$/i.test(ext) ? ext : '.pdf';
    const unique = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
    cb(null, `${unique}${safeExt}`);
  },
});

function orgDocFileFilter(_req, file, cb) {
  if (!ORG_DOC_MIME_TYPES.has(file.mimetype)) {
    cb(new AppError('Organization documents must be PDF, JPEG, PNG, or WebP.', 400));
    return;
  }
  cb(null, true);
}

const uploadOnboardingOrganizationDocument = multer({
  storage: orgDocStorage,
  fileFilter: orgDocFileFilter,
  limits: {
    fileSize: 10 * 1024 * 1024,
  },
}).single('file');

function buildOnboardingDocumentUrl(_req, filename) {
  return `/uploads/onboarding-documents/${filename}`;
}

function extractOnboardingDocumentFilename(fileUrl) {
  if (!fileUrl || typeof fileUrl !== 'string') return null;

  const marker = '/uploads/onboarding-documents/';
  const index = fileUrl.indexOf(marker);
  if (index === -1) return null;

  const filename = fileUrl.slice(index + marker.length).split('?')[0].split('#')[0];
  if (
    !filename ||
    filename.includes('..') ||
    filename.includes('/') ||
    filename.includes('\\')
  ) {
    return null;
  }

  return filename;
}

function deleteLocalOnboardingDocument(fileUrl) {
  const filename = extractOnboardingDocumentFilename(fileUrl);
  if (!filename) return false;

  const absolutePath = path.join(ONBOARDING_DOCUMENTS_DIR, filename);
  if (!fs.existsSync(absolutePath)) return false;

  try {
    fs.unlinkSync(absolutePath);
    return true;
  } catch {
    return false;
  }
}

const SHAREHOLDER_CSV_MIME_TYPES = new Set([
  'text/csv',
  'application/csv',
  'text/plain',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/octet-stream',
]);

const shareholderCsvStorage = multer.diskStorage({
  destination(_req, _file, cb) {
    ensureUploadDirs();
    cb(null, ONBOARDING_DOCUMENTS_DIR);
  },
  filename(_req, file, cb) {
    const ext = path.extname(file.originalname || '').toLowerCase();
    const safeExt = ['.csv', '.txt', '.xlsx', '.xls'].includes(ext) ? ext : '.xlsx';
    const unique = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
    cb(null, `${unique}${safeExt}`);
  },
});

function shareholderCsvFileFilter(_req, file, cb) {
  const ext = path.extname(file.originalname || '').toLowerCase();
  if (ext && !['.csv', '.txt', '.xlsx', '.xls'].includes(ext)) {
    cb(new AppError('Shareholder file must be an Excel (.xlsx) or CSV file.', 400));
    return;
  }
  if (file.mimetype && !SHAREHOLDER_CSV_MIME_TYPES.has(file.mimetype)) {
    cb(new AppError('Shareholder file must be an Excel (.xlsx) or CSV file.', 400));
    return;
  }
  cb(null, true);
}

const uploadOnboardingShareholderCsv = multer({
  storage: shareholderCsvStorage,
  fileFilter: shareholderCsvFileFilter,
  limits: {
    fileSize: 5 * 1024 * 1024,
  },
}).single('file');

const PROFILE_MEDIA_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'application/pdf',
  'video/mp4',
  'video/quicktime',
  'video/webm',
]);

const profileMediaStorage = multer.diskStorage({
  destination(_req, _file, cb) {
    ensureUploadDirs();
    cb(null, ONBOARDING_PROFILE_DIR);
  },
  filename(_req, file, cb) {
    const ext = path.extname(file.originalname || '').toLowerCase() || '.bin';
    const safeExt = /^\.(jpe?g|png|webp|pdf|mp4|mov|webm)$/i.test(ext) ? ext : '.bin';
    const unique = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
    cb(null, `${unique}${safeExt}`);
  },
});

function profileMediaFileFilter(_req, file, cb) {
  if (!PROFILE_MEDIA_MIME_TYPES.has(file.mimetype)) {
    cb(new AppError('File must be an image, PDF, or video (mp4/mov/webm).', 400));
    return;
  }
  cb(null, true);
}

const profileMediaLimits = {
  fileSize: 25 * 1024 * 1024,
};

const uploadOnboardingProfileMedia = multer({
  storage: profileMediaStorage,
  fileFilter: profileMediaFileFilter,
  limits: profileMediaLimits,
}).single('file');

const uploadOnboardingProfileBranding = multer({
  storage: profileMediaStorage,
  fileFilter: profileMediaFileFilter,
  limits: profileMediaLimits,
}).fields([
  { name: 'logo', maxCount: 1 },
  { name: 'cover', maxCount: 1 },
]);

const uploadOnboardingProfileShowcase = multer({
  storage: profileMediaStorage,
  fileFilter: profileMediaFileFilter,
  limits: profileMediaLimits,
}).fields([
  { name: 'video', maxCount: 1 },
  { name: 'presentation', maxCount: 1 },
]);

function buildOnboardingProfileMediaUrl(_req, filename) {
  return `/uploads/onboarding-profile/${filename}`;
}

function extractOnboardingProfileFilename(fileUrl) {
  if (!fileUrl || typeof fileUrl !== 'string') return null;

  const marker = '/uploads/onboarding-profile/';
  const index = fileUrl.indexOf(marker);
  if (index === -1) return null;

  const filename = fileUrl.slice(index + marker.length).split('?')[0].split('#')[0];
  if (
    !filename ||
    filename.includes('..') ||
    filename.includes('/') ||
    filename.includes('\\')
  ) {
    return null;
  }

  return filename;
}

function deleteLocalOnboardingProfileMedia(fileUrl) {
  const filename = extractOnboardingProfileFilename(fileUrl);
  if (!filename) return false;

  const absolutePath = path.join(ONBOARDING_PROFILE_DIR, filename);
  if (!fs.existsSync(absolutePath)) return false;

  try {
    fs.unlinkSync(absolutePath);
    return true;
  } catch {
    return false;
  }
}

const FINANCIAL_DOC_MIME_TYPES = new Set([
  'application/pdf',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'text/csv',
  'application/csv',
  'text/plain',
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'application/octet-stream',
]);

const financialDocStorage = multer.diskStorage({
  destination(_req, _file, cb) {
    ensureUploadDirs();
    cb(null, ONBOARDING_FINANCIALS_DIR);
  },
  filename(_req, file, cb) {
    const ext = path.extname(file.originalname || '').toLowerCase() || '.bin';
    const safeExt = /^\.(pdf|xlsx|xls|csv|jpe?g|png|webp)$/i.test(ext) ? ext : '.bin';
    const unique = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
    cb(null, `${unique}${safeExt}`);
  },
});

function financialDocFileFilter(_req, file, cb) {
  const ext = path.extname(file.originalname || '').toLowerCase();
  if (ext && !['.pdf', '.xlsx', '.xls', '.csv', '.jpg', '.jpeg', '.png', '.webp'].includes(ext)) {
    cb(new AppError('Financial documents must be PDF, Excel, CSV, or an image.', 400));
    return;
  }
  if (file.mimetype && !FINANCIAL_DOC_MIME_TYPES.has(file.mimetype)) {
    cb(new AppError('Financial documents must be PDF, Excel, CSV, or an image.', 400));
    return;
  }
  cb(null, true);
}

const uploadOnboardingFinancialDocument = multer({
  storage: financialDocStorage,
  fileFilter: financialDocFileFilter,
  limits: {
    fileSize: 10 * 1024 * 1024,
  },
}).single('file');

const debtDocStorage = multer.diskStorage({
  destination(_req, _file, cb) {
    ensureUploadDirs();
    cb(null, ONBOARDING_DEBT_DIR);
  },
  filename(_req, file, cb) {
    const ext = path.extname(file.originalname || '').toLowerCase() || '.bin';
    const safeExt = /^\.(pdf|xlsx|xls|csv|jpe?g|png|webp)$/i.test(ext) ? ext : '.bin';
    const unique = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
    cb(null, `${unique}${safeExt}`);
  },
});

const uploadOnboardingDebtDocument = multer({
  storage: debtDocStorage,
  fileFilter: financialDocFileFilter,
  limits: {
    fileSize: 25 * 1024 * 1024,
  },
}).single('file');

function buildOnboardingFinancialUrl(_req, filename) {
  return `/uploads/onboarding-financials/${filename}`;
}

function extractOnboardingFinancialFilename(fileUrl) {
  if (!fileUrl || typeof fileUrl !== 'string') return null;

  const marker = '/uploads/onboarding-financials/';
  const index = fileUrl.indexOf(marker);
  if (index === -1) return null;

  const filename = fileUrl.slice(index + marker.length).split('?')[0].split('#')[0];
  if (
    !filename ||
    filename.includes('..') ||
    filename.includes('/') ||
    filename.includes('\\')
  ) {
    return null;
  }

  return filename;
}

function deleteLocalOnboardingFinancial(fileUrl) {
  const filename = extractOnboardingFinancialFilename(fileUrl);
  if (!filename) return false;

  const absolutePath = path.join(ONBOARDING_FINANCIALS_DIR, filename);
  if (!fs.existsSync(absolutePath)) return false;

  try {
    fs.unlinkSync(absolutePath);
    return true;
  } catch {
    return false;
  }
}

function buildOnboardingDebtUrl(_req, filename) {
  return `/uploads/onboarding-debt/${filename}`;
}

function extractOnboardingDebtFilename(fileUrl) {
  if (!fileUrl || typeof fileUrl !== 'string') return null;

  const marker = '/uploads/onboarding-debt/';
  const index = fileUrl.indexOf(marker);
  if (index === -1) return null;

  const filename = fileUrl.slice(index + marker.length).split('?')[0].split('#')[0];
  if (
    !filename ||
    filename.includes('..') ||
    filename.includes('/') ||
    filename.includes('\\')
  ) {
    return null;
  }

  return filename;
}

function deleteLocalOnboardingDebt(fileUrl) {
  const filename = extractOnboardingDebtFilename(fileUrl);
  if (!filename) return false;

  const absolutePath = path.join(ONBOARDING_DEBT_DIR, filename);
  if (!fs.existsSync(absolutePath)) return false;

  try {
    fs.unlinkSync(absolutePath);
    return true;
  } catch {
    return false;
  }
}

const loanLogoStorage = multer.diskStorage({
  destination(_req, _file, cb) {
    ensureUploadDirs();
    cb(null, LOANS_DIR);
  },
  filename(_req, file, cb) {
    const ext = path.extname(file.originalname || '').toLowerCase() || '.png';
    const safeExt = /^\.(jpe?g|png)$/i.test(ext) ? ext : '.png';
    const unique = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
    cb(null, `${unique}${safeExt}`);
  },
});

function loanLogoFileFilter(_req, file, cb) {
  if (!LOAN_LOGO_MIME_TYPES.has(file.mimetype)) {
    cb(new AppError('Loan logo must be JPEG or PNG.', 400));
    return;
  }
  cb(null, true);
}

const uploadLoanLogoImage = multer({
  storage: loanLogoStorage,
  fileFilter: loanLogoFileFilter,
  limits: {
    fileSize: LOAN_LOGO_MAX_BYTES,
  },
}).single('file');

function createProfileLogoStorage(destinationDir) {
  return multer.diskStorage({
    destination(_req, _file, cb) {
      ensureUploadDirs();
      cb(null, destinationDir);
    },
    filename(_req, file, cb) {
      const ext = path.extname(file.originalname || '').toLowerCase() || '.png';
      const safeExt = /^\.(jpe?g|png)$/i.test(ext) ? ext : '.png';
      const unique = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
      cb(null, `${unique}${safeExt}`);
    },
  });
}

function profileLogoFileFilter(_req, file, cb) {
  if (!LOAN_LOGO_MIME_TYPES.has(file.mimetype)) {
    cb(new AppError('Logo must be JPEG or PNG.', 400));
    return;
  }
  cb(null, true);
}

const uploadCorporateLogoImage = multer({
  storage: createProfileLogoStorage(CORPORATES_DIR),
  fileFilter: profileLogoFileFilter,
  limits: { fileSize: PROFILE_LOGO_MAX_BYTES },
}).single('file');

const uploadInvestorLogoImage = multer({
  storage: createProfileLogoStorage(INVESTORS_DIR),
  fileFilter: profileLogoFileFilter,
  limits: { fileSize: PROFILE_LOGO_MAX_BYTES },
}).single('file');

function getPublicBaseUrl(req) {
  if (process.env.APP_PUBLIC_URL) {
    return process.env.APP_PUBLIC_URL.replace(/\/$/, '');
  }

  if (!req) {
    return '';
  }

  const protocol = req.get('x-forwarded-proto') || req.protocol || 'http';
  const host = req.get('x-forwarded-host') || req.get('host');
  return `${protocol}://${host}`;
}

/**
 * Normalize any absolute/relative upload URL to a portable stored path:
 * `/uploads/.../filename.ext`
 */
function toStoredUploadPath(urlOrPath) {
  if (!urlOrPath || typeof urlOrPath !== 'string') return null;

  const trimmed = urlOrPath.trim();
  if (!trimmed) return null;

  // Prefer stripping /api/uploads → /uploads for portable storage
  const apiUploadsIdx = trimmed.indexOf('/api/uploads/');
  if (apiUploadsIdx !== -1) {
    return trimmed.slice(apiUploadsIdx + '/api'.length).split('?')[0].split('#')[0];
  }

  const uploadsIdx = trimmed.indexOf('/uploads/');
  if (uploadsIdx !== -1) {
    return trimmed.slice(uploadsIdx).split('?')[0].split('#')[0];
  }

  if (trimmed.startsWith('uploads/')) {
    return `/${trimmed.split('?')[0].split('#')[0]}`;
  }

  // Bare image filename — leave unchanged; callers pass folder-aware paths
  return trimmed;
}

/** Browser path that works behind LiteSpeed (/api → Express). */
function toApiUploadsPath(storedPath) {
  if (!storedPath || !storedPath.startsWith('/uploads/')) {
    return storedPath;
  }
  return `/api${storedPath}`;
}

/**
 * Turn a stored path (or legacy absolute URL) into a browser-reachable URL.
 * Uses /api/uploads/... so live reverse-proxy (which only forwards /api) works.
 */
function resolvePublicUploadUrl(stored, req = null) {
  if (!stored) return null;

  const pathOnly = toStoredUploadPath(stored);
  if (!pathOnly) return null;

  // External URL (not under /uploads/)
  if (!pathOnly.startsWith('/uploads/')) {
    return pathOnly;
  }

  const publicPath = toApiUploadsPath(pathOnly);
  const base = getPublicBaseUrl(req);
  if (base) {
    return `${base}${publicPath}`;
  }

  return publicPath;
}

function buildUploadedFileUrl(_req, filename) {
  return `/uploads/corporate-cards/${filename}`;
}

function buildCorporateProfileDocUrl(_req, filename) {
  return `/uploads/corporate-profile-docs/${filename}`;
}

function buildLoanLogoUrl(_req, filename) {
  return `/uploads/loans/${filename}`;
}

function buildCorporateLogoUrl(_req, filename) {
  return `/uploads/corporates/${filename}`;
}

function buildInvestorLogoUrl(_req, filename) {
  return `/uploads/investors/${filename}`;
}

function validateLoanLogoDimensions(filePath) {
  return validateProfileLogoDimensions(filePath, 'Logo');
}

function validateProfileLogoDimensions(filePath, label = 'Logo') {
  let dimensions;

  try {
    dimensions = imageSize(fs.readFileSync(filePath));
  } catch {
    throw new AppError(`Unable to read ${label.toLowerCase()} image dimensions.`, 400);
  }

  const width = Number(dimensions?.width || 0);
  const height = Number(dimensions?.height || 0);

  if (!width || !height) {
    throw new AppError(`Unable to determine ${label.toLowerCase()} image size.`, 400);
  }

  if (width < PROFILE_LOGO_MIN_WIDTH || height < PROFILE_LOGO_MIN_HEIGHT) {
    throw new AppError(
      `${label} must be at least ${PROFILE_LOGO_MIN_WIDTH}x${PROFILE_LOGO_MIN_HEIGHT}px.`,
      400
    );
  }

  if (width > PROFILE_LOGO_MAX_WIDTH || height > PROFILE_LOGO_MAX_HEIGHT) {
    throw new AppError(
      `${label} must be at most ${PROFILE_LOGO_MAX_WIDTH}x${PROFILE_LOGO_MAX_HEIGHT}px (got ${width}x${height}).`,
      400
    );
  }

  return { width, height };
}

function extractUploadFilename(fileUrl, folderMarker) {
  if (!fileUrl || typeof fileUrl !== 'string') return null;

  const normalized = toStoredUploadPath(fileUrl) || fileUrl;
  const index = normalized.indexOf(folderMarker);
  if (index === -1) return null;

  const filename = normalized.slice(index + folderMarker.length).split('?')[0].split('#')[0];
  if (
    !filename ||
    filename.includes('..') ||
    filename.includes('/') ||
    filename.includes('\\')
  ) {
    return null;
  }

  return filename;
}

function extractLoanLogoFilename(fileUrl) {
  return extractUploadFilename(fileUrl, '/uploads/loans/');
}

function deleteLocalUpload(fileUrl, folderMarker, directory) {
  const filename = extractUploadFilename(fileUrl, folderMarker);
  if (!filename) return false;

  const absolutePath = path.join(directory, filename);
  if (!fs.existsSync(absolutePath)) return false;

  try {
    fs.unlinkSync(absolutePath);
    return true;
  } catch {
    return false;
  }
}

function deleteLocalLoanLogo(fileUrl) {
  return deleteLocalUpload(fileUrl, '/uploads/loans/', LOANS_DIR);
}

function deleteLocalCorporateLogo(fileUrl) {
  return deleteLocalUpload(fileUrl, '/uploads/corporates/', CORPORATES_DIR);
}

function deleteLocalInvestorLogo(fileUrl) {
  return deleteLocalUpload(fileUrl, '/uploads/investors/', INVESTORS_DIR);
}

const NETWORKING_REEL_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'video/mp4',
  'video/quicktime',
  'video/webm',
]);

const networkingReelStorage = multer.diskStorage({
  destination(_req, _file, cb) {
    ensureUploadDirs();
    cb(null, NETWORKING_REELS_DIR);
  },
  filename(_req, file, cb) {
    const ext = path.extname(file.originalname || '').toLowerCase() || '.bin';
    const safeExt = /^\.(jpe?g|png|webp|mp4|mov|webm)$/i.test(ext) ? ext : '.bin';
    const unique = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
    cb(null, `${unique}${safeExt}`);
  },
});

function networkingReelFileFilter(_req, file, cb) {
  if (!NETWORKING_REEL_MIME_TYPES.has(file.mimetype)) {
    cb(new AppError('Reel creative must be JPG, PNG, WEBP, MP4, MOV, or WEBM.', 400));
    return;
  }
  cb(null, true);
}

const uploadNetworkingReelCreative = multer({
  storage: networkingReelStorage,
  fileFilter: networkingReelFileFilter,
  limits: {
    fileSize: 50 * 1024 * 1024,
  },
}).fields([
  { name: 'file', maxCount: 1 },
  { name: 'media', maxCount: 1 },
  { name: 'creative', maxCount: 1 },
]);

function pickNetworkingReelFile(req) {
  if (req?.file) return req.file;
  const files = req?.files;
  if (!files) return null;
  if (Array.isArray(files)) return files[0] || null;
  return files.file?.[0] || files.media?.[0] || files.creative?.[0] || null;
}

function buildNetworkingReelUrl(_req, filename) {
  return `/uploads/networking-reels/${filename}`;
}

function deleteLocalNetworkingReel(fileUrl) {
  return deleteLocalUpload(fileUrl, '/uploads/networking-reels/', NETWORKING_REELS_DIR);
}

const COMMUNITY_ATTACHMENT_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/gif',
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.ms-powerpoint',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'text/plain',
]);

const communityAttachmentStorage = multer.diskStorage({
  destination(_req, _file, cb) {
    ensureUploadDirs();
    cb(null, COMMUNITY_ATTACHMENTS_DIR);
  },
  filename(_req, file, cb) {
    const ext = path.extname(file.originalname || '').toLowerCase() || '.bin';
    const safeExt = /^\.(jpe?g|png|webp|gif|pdf|doc|docx|xls|xlsx|ppt|pptx|txt)$/i.test(ext)
      ? ext
      : '.bin';
    const unique = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
    cb(null, `${unique}${safeExt}`);
  },
});

function communityAttachmentFileFilter(_req, file, cb) {
  if (!COMMUNITY_ATTACHMENT_MIME_TYPES.has(file.mimetype)) {
    cb(new AppError('Attachment must be an image or document (PDF/DOC/XLS/PPT/TXT).', 400));
    return;
  }
  cb(null, true);
}

const uploadCommunityAttachment = multer({
  storage: communityAttachmentStorage,
  fileFilter: communityAttachmentFileFilter,
  limits: {
    fileSize: 20 * 1024 * 1024,
  },
}).fields([
  { name: 'file', maxCount: 1 },
  { name: 'attachment', maxCount: 1 },
  { name: 'image', maxCount: 1 },
  { name: 'document', maxCount: 1 },
]);

function pickCommunityAttachmentFile(req) {
  if (req?.file) return req.file;
  const files = req?.files;
  if (!files) return null;
  if (Array.isArray(files)) return files[0] || null;
  return (
    files.file?.[0] ||
    files.attachment?.[0] ||
    files.image?.[0] ||
    files.document?.[0] ||
    null
  );
}

function buildCommunityAttachmentUrl(_req, filename) {
  return `/uploads/community-attachments/${filename}`;
}

function deleteLocalCommunityAttachment(fileUrl) {
  return deleteLocalUpload(fileUrl, '/uploads/community-attachments/', COMMUNITY_ATTACHMENTS_DIR);
}

const ANNOUNCEMENT_ATTACHMENT_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/gif',
  'video/mp4',
  'video/quicktime',
  'video/webm',
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.ms-powerpoint',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'text/plain',
]);

const announcementAttachmentStorage = multer.diskStorage({
  destination(_req, _file, cb) {
    ensureUploadDirs();
    cb(null, CORPORATE_ANNOUNCEMENTS_DIR);
  },
  filename(_req, file, cb) {
    const ext = path.extname(file.originalname || '').toLowerCase() || '.bin';
    const safeExt = /^\.(jpe?g|png|webp|gif|mp4|mov|webm|pdf|doc|docx|xls|xlsx|ppt|pptx|txt)$/i.test(
      ext
    )
      ? ext
      : '.bin';
    const unique = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
    cb(null, `${unique}${safeExt}`);
  },
});

function announcementAttachmentFileFilter(_req, file, cb) {
  if (!ANNOUNCEMENT_ATTACHMENT_MIME_TYPES.has(file.mimetype)) {
    cb(
      new AppError(
        'Attachment must be an image, video, or document (PDF/DOC/XLS/PPT/TXT).',
        400
      )
    );
    return;
  }
  cb(null, true);
}

const uploadCorporateAnnouncementMedia = multer({
  storage: announcementAttachmentStorage,
  fileFilter: announcementAttachmentFileFilter,
  limits: {
    fileSize: 20 * 1024 * 1024,
    files: 10,
  },
}).fields([
  { name: 'attachments', maxCount: 10 },
  { name: 'media', maxCount: 10 },
  { name: 'files', maxCount: 10 },
  { name: 'file', maxCount: 10 },
]);

function pickCorporateAnnouncementFiles(req) {
  const files = req?.files;
  if (!files) return [];
  if (Array.isArray(files)) return files;
  return [
    ...(files.attachments || []),
    ...(files.media || []),
    ...(files.files || []),
    ...(files.file || []),
  ];
}

function buildCorporateAnnouncementUrl(_req, filename) {
  return `/uploads/corporate-announcements/${filename}`;
}

function deleteLocalCorporateAnnouncement(fileUrl) {
  return deleteLocalUpload(
    fileUrl,
    '/uploads/corporate-announcements/',
    CORPORATE_ANNOUNCEMENTS_DIR
  );
}

const COMMUNITY_IMAGE_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
]);

const communityImageStorage = multer.diskStorage({
  destination(_req, _file, cb) {
    ensureUploadDirs();
    cb(null, COMMUNITY_IMAGES_DIR);
  },
  filename(_req, file, cb) {
    const ext = path.extname(file.originalname || '').toLowerCase() || '.jpg';
    const safeExt = /^\.(jpe?g|png|webp)$/i.test(ext) ? ext : '.jpg';
    const unique = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
    cb(null, `${unique}${safeExt}`);
  },
});

function communityImageFileFilter(_req, file, cb) {
  if (!COMMUNITY_IMAGE_MIME_TYPES.has(file.mimetype)) {
    cb(new AppError('Community image must be JPG, PNG, or WEBP.', 400));
    return;
  }
  cb(null, true);
}

const uploadCommunityImage = multer({
  storage: communityImageStorage,
  fileFilter: communityImageFileFilter,
  limits: {
    fileSize: 5 * 1024 * 1024,
  },
}).fields([
  { name: 'image', maxCount: 1 },
  { name: 'file', maxCount: 1 },
  { name: 'communityImage', maxCount: 1 },
]);

function pickCommunityImageFile(req) {
  if (req?.file) return req.file;
  const files = req?.files;
  if (!files) return null;
  if (Array.isArray(files)) return files[0] || null;
  return (
    files.image?.[0] ||
    files.communityImage?.[0] ||
    files.file?.[0] ||
    null
  );
}

function buildCommunityImageUrl(_req, filename) {
  return `/uploads/community-images/${filename}`;
}

function deleteLocalCommunityImage(fileUrl) {
  return deleteLocalUpload(fileUrl, '/uploads/community-images/', COMMUNITY_IMAGES_DIR);
}

const CML_MIME_TYPES = new Set([
  'application/pdf',
  'image/jpeg',
  'image/jpg',
]);

const investorKycCmlStorage = multer.diskStorage({
  destination(_req, _file, cb) {
    ensureUploadDirs();
    cb(null, INVESTOR_KYC_CML_DIR);
  },
  filename(_req, file, cb) {
    const ext = path.extname(file.originalname || '').toLowerCase() || '.pdf';
    const safeExt = /^\.(pdf|jpe?g)$/i.test(ext) ? ext : '.pdf';
    const unique = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
    cb(null, `${unique}${safeExt}`);
  },
});

function investorKycCmlFileFilter(_req, file, cb) {
  if (!CML_MIME_TYPES.has(file.mimetype)) {
    cb(new AppError('CML must be JPEG or PDF.', 400));
    return;
  }
  cb(null, true);
}

const uploadInvestorKycCml = multer({
  storage: investorKycCmlStorage,
  fileFilter: investorKycCmlFileFilter,
  limits: {
    fileSize: 5 * 1024 * 1024,
  },
}).single('file');

function buildInvestorKycCmlUrl(_req, filename) {
  return `/uploads/investor-kyc-cml/${filename}`;
}

function extractInvestorKycCmlFilename(fileUrl) {
  if (!fileUrl || typeof fileUrl !== 'string') return null;

  const marker = '/uploads/investor-kyc-cml/';
  const index = fileUrl.indexOf(marker);
  if (index === -1) return null;

  const filename = fileUrl.slice(index + marker.length).split('?')[0].split('#')[0];
  if (
    !filename ||
    filename.includes('..') ||
    filename.includes('/') ||
    filename.includes('\\')
  ) {
    return null;
  }

  return filename;
}

function deleteLocalInvestorKycCml(fileUrl) {
  const filename = extractInvestorKycCmlFilename(fileUrl);
  if (!filename) return false;

  const absolutePath = path.join(INVESTOR_KYC_CML_DIR, filename);
  if (!fs.existsSync(absolutePath)) return false;

  try {
    fs.unlinkSync(absolutePath);
    return true;
  } catch {
    return false;
  }
}

const COI_MIME_TYPES = new Set([
  'application/pdf',
  'image/jpeg',
  'image/jpg',
  'image/png',
]);

const COI_SIGNATURE_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
]);

const investorKycCoiStorage = multer.diskStorage({
  destination(_req, _file, cb) {
    ensureUploadDirs();
    cb(null, INVESTOR_KYC_COI_DIR);
  },
  filename(_req, file, cb) {
    const ext = path.extname(file.originalname || '').toLowerCase() || '.pdf';
    const safeExt =
      file.fieldname === 'signature'
        ? /^\.(jpe?g|png|webp)$/i.test(ext)
          ? ext
          : '.png'
        : /^\.(pdf|jpe?g|png)$/i.test(ext)
          ? ext
          : '.pdf';
    const unique = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
    const prefix = file.fieldname === 'signature' ? 'sign' : 'coi';
    cb(null, `${prefix}-${unique}${safeExt}`);
  },
});

function investorKycCoiFileFilter(_req, file, cb) {
  if (file.fieldname === 'signature') {
    if (!COI_SIGNATURE_MIME_TYPES.has(file.mimetype)) {
      cb(new AppError('Authorized person signature must be JPEG, PNG, or WebP.', 400));
      return;
    }
    cb(null, true);
    return;
  }

  if (!COI_MIME_TYPES.has(file.mimetype)) {
    cb(new AppError('COI must be PDF, JPEG, or PNG.', 400));
    return;
  }
  cb(null, true);
}

const uploadInvestorKycCoi = multer({
  storage: investorKycCoiStorage,
  fileFilter: investorKycCoiFileFilter,
  limits: {
    fileSize: 10 * 1024 * 1024,
  },
}).fields([
  { name: 'file', maxCount: 1 },
  { name: 'signature', maxCount: 1 },
]);

function buildInvestorKycCoiUrl(_req, filename) {
  return `/uploads/investor-kyc-coi/${filename}`;
}

function extractInvestorKycCoiFilename(fileUrl) {
  if (!fileUrl || typeof fileUrl !== 'string') return null;

  const marker = '/uploads/investor-kyc-coi/';
  const index = fileUrl.indexOf(marker);
  if (index === -1) return null;

  const filename = fileUrl.slice(index + marker.length).split('?')[0].split('#')[0];
  if (
    !filename ||
    filename.includes('..') ||
    filename.includes('/') ||
    filename.includes('\\')
  ) {
    return null;
  }

  return filename;
}

function deleteLocalInvestorKycCoi(fileUrl) {
  const filename = extractInvestorKycCoiFilename(fileUrl);
  if (!filename) return false;

  const absolutePath = path.join(INVESTOR_KYC_COI_DIR, filename);
  if (!fs.existsSync(absolutePath)) return false;

  try {
    fs.unlinkSync(absolutePath);
    return true;
  } catch {
    return false;
  }
}

module.exports = {
  UPLOAD_ROOT,
  LOANS_DIR,
  CORPORATES_DIR,
  INVESTORS_DIR,
  LOAN_LOGO_MAX_BYTES,
  LOAN_LOGO_MAX_WIDTH,
  LOAN_LOGO_MAX_HEIGHT,
  LOAN_LOGO_MIN_WIDTH,
  LOAN_LOGO_MIN_HEIGHT,
  PROFILE_LOGO_MAX_BYTES,
  PROFILE_LOGO_MAX_WIDTH,
  PROFILE_LOGO_MAX_HEIGHT,
  PROFILE_LOGO_MIN_WIDTH,
  PROFILE_LOGO_MIN_HEIGHT,
  uploadCorporateCardImage,
  uploadOrderDocumentPdf,
  uploadCorporateProfileDocumentPdf,
  uploadOnboardingSignatureImage,
  uploadOnboardingOrganizationDocument,
  uploadOnboardingProfileMedia,
  uploadOnboardingProfileBranding,
  uploadOnboardingProfileShowcase,
  uploadOnboardingShareholderCsv,
  uploadOnboardingFinancialDocument,
  uploadOnboardingDebtDocument,
  handleMulterUpload,
  uploadLoanLogoImage,
  uploadCorporateLogoImage,
  uploadInvestorLogoImage,
  uploadInvestorKycCml,
  uploadInvestorKycCoi,
  uploadNetworkingReelCreative,
  pickNetworkingReelFile,
  uploadCommunityAttachment,
  pickCommunityAttachmentFile,
  uploadCorporateAnnouncementMedia,
  pickCorporateAnnouncementFiles,
  buildCorporateAnnouncementUrl,
  deleteLocalCorporateAnnouncement,
  buildCommunityAttachmentUrl,
  deleteLocalCommunityAttachment,
  uploadCommunityImage,
  pickCommunityImageFile,
  buildCommunityImageUrl,
  deleteLocalCommunityImage,
  buildUploadedFileUrl,
  buildCorporateProfileDocUrl,
  buildOnboardingSignatureUrl,
  buildOnboardingDocumentUrl,
  buildOnboardingProfileMediaUrl,
  buildOnboardingFinancialUrl,
  buildOnboardingDebtUrl,
  buildLoanLogoUrl,
  buildInvestorKycCmlUrl,
  buildInvestorKycCoiUrl,
  deleteLocalOnboardingSignature,
  deleteLocalOnboardingDocument,
  deleteLocalOnboardingProfileMedia,
  deleteLocalOnboardingFinancial,
  deleteLocalOnboardingDebt,
  deleteLocalInvestorKycCml,
  deleteLocalInvestorKycCoi,
  buildCorporateLogoUrl,
  buildInvestorLogoUrl,
  buildNetworkingReelUrl,
  toStoredUploadPath,
  toApiUploadsPath,
  resolvePublicUploadUrl,
  validateLoanLogoDimensions,
  validateProfileLogoDimensions,
  deleteLocalLoanLogo,
  deleteLocalCorporateLogo,
  deleteLocalInvestorLogo,
  deleteLocalNetworkingReel,
  extractLoanLogoFilename,
  getPublicBaseUrl,
  ensureUploadDirs,
};
