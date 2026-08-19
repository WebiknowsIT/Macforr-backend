const fs = require('fs');
const path = require('path');
const multer = require('multer');
const { imageSize } = require('image-size');
const AppError = require('../errors/AppError');

const UPLOAD_ROOT = path.join(__dirname, '..', '..', '..', 'uploads');
const CORPORATE_CARDS_DIR = path.join(UPLOAD_ROOT, 'corporate-cards');
const ORDER_DOCUMENTS_DIR = path.join(UPLOAD_ROOT, 'order-documents');
const CORPORATE_PROFILE_DOCS_DIR = path.join(UPLOAD_ROOT, 'corporate-profile-docs');
const LOANS_DIR = path.join(UPLOAD_ROOT, 'loans');
const CORPORATES_DIR = path.join(UPLOAD_ROOT, 'corporates');
const INVESTORS_DIR = path.join(UPLOAD_ROOT, 'investors');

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
    LOANS_DIR,
    CORPORATES_DIR,
    INVESTORS_DIR,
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
  uploadLoanLogoImage,
  uploadCorporateLogoImage,
  uploadInvestorLogoImage,
  buildUploadedFileUrl,
  buildCorporateProfileDocUrl,
  buildLoanLogoUrl,
  buildCorporateLogoUrl,
  buildInvestorLogoUrl,
  toStoredUploadPath,
  toApiUploadsPath,
  resolvePublicUploadUrl,
  validateLoanLogoDimensions,
  validateProfileLogoDimensions,
  deleteLocalLoanLogo,
  deleteLocalCorporateLogo,
  deleteLocalInvestorLogo,
  extractLoanLogoFilename,
  getPublicBaseUrl,
  ensureUploadDirs,
};
