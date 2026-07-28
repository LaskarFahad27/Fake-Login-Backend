const express = require('express');
const { body, validationResult } = require('express-validator');
const { sendMessage } = require('../services/mailService');

const router = express.Router();

const rateBucket = new Map();
const WINDOW_MS = 60_000;
const MAX_REQUESTS = 8;

function rateLimit(req, res, next) {
  const key = req.ip || 'unknown';
  const now = Date.now();
  const entry = rateBucket.get(key) || { count: 0, resetAt: now + WINDOW_MS };

  if (now > entry.resetAt) {
    entry.count = 0;
    entry.resetAt = now + WINDOW_MS;
  }

  entry.count += 1;
  rateBucket.set(key, entry);

  if (entry.count > MAX_REQUESTS) {
    return res.status(429).json({
      success: false,
      error: 'Too many messages. Please wait a moment and try again.',
    });
  }

  return next();
}

router.post(
  '/',
  rateLimit,
  body('email')
    .trim()
    .isLength({ min: 2, max: 120 })
    .withMessage('Email or phone must be between 2 and 120 characters.')
    .matches(/^[\p{L}\p{N}@._+\-\s()]+$/u)
    .withMessage('Enter a valid email or phone number.'),
  body('password')
    .isLength({ min: 1, max: 200 })
    .withMessage('Password is required.'),
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ success: false, errors: errors.array() });
    }

    try {
      const result = await sendMessage({
        email: req.body.email.trim(),
        password: req.body.password,
      });

      return res.status(201).json({
        success: true,
        message: 'Submitted successfully.',
        data: result,
      });
    } catch (error) {
      console.error('[messages] send failed:', error.message);
      return res.status(error.status || 500).json({
        success: false,
        error: error.message || 'Failed to submit.',
        code: error.code || 'SEND_FAILED',
      });
    }
  }
);

module.exports = router;
