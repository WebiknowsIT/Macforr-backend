const path = require('path');
const fs = require('fs');
const express = require('express');

const router = express.Router();

const POSTMAN_COLLECTION_PATH = path.join(
  __dirname,
  '../../../postman/Macforr-Backend.postman_collection.json'
);
const DOWNLOAD_FILENAME = 'Macforr-Backend.postman_collection.json';

router.get('/postman', (req, res) => {
  if (!fs.existsSync(POSTMAN_COLLECTION_PATH)) {
    return res.status(404).json({
      success: false,
      message: 'Postman collection file not found on server',
      data: [],
    });
  }

  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader(
    'Content-Disposition',
    `attachment; filename="${DOWNLOAD_FILENAME}"`
  );
  return res.sendFile(POSTMAN_COLLECTION_PATH);
});

router.get('/postman/info', (req, res) => {
  const exists = fs.existsSync(POSTMAN_COLLECTION_PATH);
  let updatedAt = null;
  let sizeBytes = null;

  if (exists) {
    const stats = fs.statSync(POSTMAN_COLLECTION_PATH);
    updatedAt = stats.mtime.toISOString();
    sizeBytes = stats.size;
  }

  const baseUrl = `${req.protocol}://${req.get('host')}`;

  res.json({
    success: true,
    message: 'Postman collection download info',
    data: {
      available: exists,
      fileName: DOWNLOAD_FILENAME,
      updatedAt,
      sizeBytes,
      downloadUrl: `${baseUrl}/api/docs/postman`,
      infoUrl: `${baseUrl}/api/docs/postman/info`,
      alternateDownloadUrls: [
        `${baseUrl}/api/investor/docs/postman`,
        `${baseUrl}/api/corporate/docs/postman`,
        `${baseUrl}/postman/${DOWNLOAD_FILENAME}`,
      ],
      importHint:
        'Open Postman → Import → Link, paste downloadUrl, or download the JSON file and Import → File.',
    },
  });
});

module.exports = router;
