require('dotenv').config();

const express = require('express');
const cors = require('cors');
const routes = require('./routes');
const errorMiddleware = require('./shared/middlewares/error.middleware');
const { UPLOAD_ROOT, ensureUploadDirs } = require('./shared/middlewares/upload.middleware');

const app = express();

ensureUploadDirs();

app.use(cors());
app.use(express.json());
app.use('/uploads', express.static(UPLOAD_ROOT));

app.get('/health', (req, res) => {
  res.json({
    success: true,
    message: 'Server is running',
  });
});

app.use('/api', routes);
app.use(errorMiddleware);

module.exports = app;
