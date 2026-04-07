require('dotenv').config();

const express = require('express');
const cors = require('cors');
const routes = require('./routes');
const errorMiddleware = require('./shared/middlewares/error.middleware');

const app = express();

app.use(cors());
app.use(express.json());

app.get('/health', (req, res) => {
  res.json({
    success: true,
    message: 'Server is running',
  });
});

app.use('/api', routes);
app.use(errorMiddleware);

module.exports = app;
