require('dotenv').config();

const path = require('path');
const express = require('express');
const cors = require('cors');
const routes = require('./routes');
const errorMiddleware = require('./shared/middlewares/error.middleware');
const { UPLOAD_ROOT, ensureUploadDirs } = require('./shared/middlewares/upload.middleware');

const app = express();

ensureUploadDirs();

app.use(
  cors({
    origin: true,
    credentials: true,
  })
);
app.use(
  express.json({
    verify(req, _res, buf) {
      if (req.originalUrl && req.originalUrl.includes('/payments/razorpay/webhook')) {
        req.rawBody = buf;
      }
    },
  })
);
// Local / direct Express access
app.use('/uploads', express.static(UPLOAD_ROOT));
// Live (LiteSpeed proxies /api → Express, but not /uploads)
app.use('/api/uploads', express.static(UPLOAD_ROOT));
app.use(
  '/postman',
  express.static(path.join(__dirname, '../postman'), {
    fallthrough: false,
    setHeaders(res, filePath) {
      if (filePath.endsWith('.json')) {
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.setHeader(
          'Content-Disposition',
          'attachment; filename="Macforr-Backend.postman_collection.json"'
        );
      }
    },
  })
);

app.get('/health', (req, res) => {
  res.json({
    success: true,
    message: 'Server is running',
  });
});

app.use('/api', routes);
app.use(errorMiddleware);

module.exports = app;
