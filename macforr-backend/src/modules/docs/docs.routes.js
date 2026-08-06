const path = require('path');
const fs = require('fs');
const express = require('express');

const router = express.Router();

const POSTMAN_COLLECTION_PATH = path.join(
  __dirname,
  '../../../postman/Macforr-Backend.postman_collection.json'
);
const DOWNLOAD_FILENAME = 'Macforr-Backend.postman_collection.json';
const POSTMAN_V21_SCHEMA =
  'https://schema.getpostman.com/json/collection/v2.1.0/collection.json';

/**
 * Load + validate Postman Collection v2.1 so Import never gets corrupt JSON.
 */
function loadValidatedCollection() {
  if (!fs.existsSync(POSTMAN_COLLECTION_PATH)) {
    const err = new Error('Postman collection file not found on server');
    err.status = 404;
    throw err;
  }

  const raw = fs.readFileSync(POSTMAN_COLLECTION_PATH, 'utf8').replace(/^\uFEFF/, '');
  let collection;

  try {
    collection = JSON.parse(raw);
  } catch (parseError) {
    const err = new Error(
      `Postman collection JSON is invalid: ${parseError.message}`
    );
    err.status = 500;
    throw err;
  }

  if (!collection || typeof collection !== 'object' || Array.isArray(collection)) {
    const err = new Error('Postman collection root must be an object');
    err.status = 500;
    throw err;
  }

  if (!collection.info || typeof collection.info !== 'object') {
    const err = new Error('Postman collection missing info object');
    err.status = 500;
    throw err;
  }

  if (collection.info.schema !== POSTMAN_V21_SCHEMA) {
    const err = new Error(
      `Unsupported Postman schema (expected Collection v2.1): ${collection.info.schema || 'missing'}`
    );
    err.status = 500;
    throw err;
  }

  if (!Array.isArray(collection.item)) {
    const err = new Error('Postman collection missing item[] array');
    err.status = 500;
    throw err;
  }

  // Re-serialize so response is clean UTF-8 JSON (no BOM / trailing junk).
  const body = `${JSON.stringify(collection, null, 2)}\n`;
  const stats = fs.statSync(POSTMAN_COLLECTION_PATH);

  return {
    body,
    updatedAt: stats.mtime.toISOString(),
    sizeBytes: Buffer.byteLength(body, 'utf8'),
    name: collection.info.name || DOWNLOAD_FILENAME,
  };
}

/**
 * Downloadable Postman Collection v2.1 JSON.
 * Import: Postman → Import → Link (this URL) or File (saved .json).
 */
router.get('/postman', (req, res) => {
  try {
    const { body } = loadValidatedCollection();

    res.status(200);
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${DOWNLOAD_FILENAME}"`
    );
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Postman-Collection-Schema', 'v2.1');
    return res.send(body);
  } catch (error) {
    return res.status(error.status || 500).json({
      success: false,
      message: error.message || 'Unable to serve Postman collection',
      data: [],
    });
  }
});

router.get('/postman/info', (req, res) => {
  const forwardedHost = req.get('x-forwarded-host');
  const host = forwardedHost || req.get('host');
  const proto = req.get('x-forwarded-proto') || req.protocol || 'http';
  const baseUrl = `${proto}://${host}`;
  const downloadUrl = `${baseUrl}/api/investor/docs/postman`;

  try {
    const meta = loadValidatedCollection();

    return res.json({
      success: true,
      message: 'Postman collection ready for Import',
      data: {
        available: true,
        valid: true,
        fileName: DOWNLOAD_FILENAME,
        collectionName: meta.name,
        contentType: 'application/json',
        format: 'postman_collection_v2.1',
        schema: POSTMAN_V21_SCHEMA,
        updatedAt: meta.updatedAt,
        sizeBytes: meta.sizeBytes,
        downloadUrl,
        infoUrl: `${baseUrl}/api/investor/docs/postman/info`,
        alternateDownloadUrls: [
          `${baseUrl}/api/docs/postman`,
          `${baseUrl}/api/corporate/docs/postman`,
        ],
        importHint:
          'Postman → Import → Link → paste downloadUrl. Or download the .json and Import → File.',
      },
    });
  } catch (error) {
    return res.status(error.status || 500).json({
      success: false,
      message: error.message || 'Postman collection unavailable',
      data: {
        available: false,
        valid: false,
        downloadUrl,
      },
    });
  }
});

module.exports = router;
