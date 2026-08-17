const fs = require('fs');
const path = require('path');
const multer = require('multer');
const AppError = require('../errors/AppError');

const UPLOAD_ROOT = path.join(process.cwd(), 'uploads');
const CORPORATE_CARDS_DIR = path.join(UPLOAD_ROOT, 'corporate-cards');
const ORDER_DOCUMENTS_DIR = path.join(UPLOAD_ROOT, 'order-documents');

function ensureUploadDirs() {
  [UPLOAD_ROOT, CORPORATE_CARDS_DIR, ORDER_DOCUMENTS_DIR].forEach((dir) => {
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

function getPublicBaseUrl(req) {
  if (process.env.APP_PUBLIC_URL) {
    return process.env.APP_PUBLIC_URL.replace(/\/$/, '');
  }

  const protocol = req.get('x-forwarded-proto') || req.protocol || 'http';
  const host = req.get('x-forwarded-host') || req.get('host');
  return `${protocol}://${host}`;
}

function buildUploadedFileUrl(req, filename) {
  return `${getPublicBaseUrl(req)}/uploads/corporate-cards/${filename}`;
}

module.exports = {
  UPLOAD_ROOT,
  uploadCorporateCardImage,
  uploadOrderDocumentPdf,
  buildUploadedFileUrl,
  getPublicBaseUrl,
  ensureUploadDirs,
};
