require('dotenv').config();

const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');

const messagesRouter = require('./routes/messages');
const adminRouter = require('./routes/admin');
const { ensureDataDir } = require('./utils/storage');

ensureDataDir();

const app = express();
const PORT = Number(process.env.PORT) || 4000;

const normalizeOrigin = (origin) => origin.trim().replace(/\/+$/, '');

const allowedOrigins = [
  ...(process.env.FRONTEND_ORIGIN || 'http://localhost:5173').split(','),
  ...(process.env.ADMIN_ORIGIN || 'http://localhost:5174').split(','),
]
  .map(normalizeOrigin)
  .filter(Boolean);

app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  })
);
app.use(
  cors({
    origin(origin, callback) {
      if (!origin || allowedOrigins.includes(normalizeOrigin(origin))) {
        return callback(null, true);
      }
      return callback(new Error('Not allowed by CORS'));
    },
    credentials: true,
  })
);
app.use(express.json({ limit: '32kb' }));
app.use(morgan('dev'));

app.get('/api/health', (_req, res) => {
  res.json({ success: true, service: 'message-gateway', status: 'ok' });
});

app.use('/api/messages', messagesRouter);
app.use('/api/admin', adminRouter);

app.use((err, _req, res, _next) => {
  if (err.message === 'Not allowed by CORS') {
    return res.status(403).json({ success: false, error: 'Origin not allowed.' });
  }
  if (err.type === 'entity.parse.failed' || err.status === 400) {
    return res.status(400).json({ success: false, error: 'Invalid JSON body.' });
  }
  console.error(err);
  return res.status(500).json({ success: false, error: 'Internal server error.' });
});

app.listen(PORT, () => {
  console.log(`Message gateway API listening on http://localhost:${PORT}`);
});
