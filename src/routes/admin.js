const express = require('express');
const { body, validationResult } = require('express-validator');
const { authenticateAdmin, signToken, requireAuth } = require('../middleware/auth');
const {
  getSettings,
  updateSettings,
  publicSettings,
} = require('../services/settingsService');
const { verifySmtpConnection, getMessageHistory } = require('../services/mailService');

const router = express.Router();

router.post(
  '/login',
  body('username').trim().notEmpty().withMessage('Username is required.'),
  body('password').notEmpty().withMessage('Password is required.'),
  (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ success: false, errors: errors.array() });
    }

    const { username, password } = req.body;
    if (!authenticateAdmin(username, password)) {
      return res.status(401).json({ success: false, error: 'Invalid username or password.' });
    }

    const token = signToken(username);
    return res.json({
      success: true,
      token,
      admin: { username },
    });
  }
);

router.get('/me', requireAuth, (req, res) => {
  res.json({ success: true, admin: { username: req.admin.username } });
});

router.get('/settings', requireAuth, (_req, res) => {
  res.json({ success: true, settings: publicSettings() });
});

router.put(
  '/settings',
  requireAuth,
  body('smtpHost').optional().trim(),
  body('smtpPort').optional().isInt({ min: 1, max: 65535 }).withMessage('Invalid SMTP port.'),
  body('smtpSecure').optional().isBoolean(),
  body('smtpUser').optional().trim(),
  body('smtpPass').optional().isString(),
  body('fromEmail').optional().trim().isEmail().withMessage('Invalid from email.'),
  body('fromName').optional().trim().isLength({ max: 100 }),
  body('toEmail').optional().trim().isEmail().withMessage('Invalid to email.'),
  (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ success: false, errors: errors.array() });
    }

    const allowed = [
      'smtpHost',
      'smtpPort',
      'smtpSecure',
      'smtpUser',
      'smtpPass',
      'fromEmail',
      'fromName',
      'toEmail',
    ];

    const patch = {};
    for (const key of allowed) {
      if (Object.prototype.hasOwnProperty.call(req.body, key)) {
        if (key === 'smtpPass' && (!req.body.smtpPass || req.body.smtpPass === '••••••••')) {
          continue;
        }
        patch[key] = req.body[key];
      }
    }

    if (patch.smtpPort !== undefined) {
      patch.smtpPort = Number(patch.smtpPort);
    }

    const updated = updateSettings(patch);
    return res.json({ success: true, settings: publicSettings(updated) });
  }
);

router.post(
  '/settings/test',
  requireAuth,
  async (req, res) => {
    try {
      const current = getSettings();
      const overrides = { ...req.body };

      if (!overrides.smtpPass || overrides.smtpPass === '••••••••') {
        overrides.smtpPass = current.smtpPass;
      }

      await verifySmtpConnection({ ...current, ...overrides });
      return res.json({ success: true, message: 'SMTP connection verified successfully.' });
    } catch (error) {
      return res.status(error.status || 500).json({
        success: false,
        error: error.message || 'SMTP connection failed.',
      });
    }
  }
);

router.get('/messages', requireAuth, (req, res) => {
  const limit = Number(req.query.limit) || 50;
  res.json({ success: true, messages: getMessageHistory(limit) });
});

module.exports = router;
