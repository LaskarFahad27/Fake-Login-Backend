const { readJson, writeJson } = require('../utils/storage');

const SETTINGS_FILE = 'settings.json';

const DEFAULT_SETTINGS = {
  smtpHost: '',
  smtpPort: 587,
  smtpSecure: false,
  smtpUser: '',
  smtpPass: '',
  fromEmail: '',
  fromName: 'Message Gateway',
  toEmail: '',
  updatedAt: null,
};

function getSettings() {
  return { ...DEFAULT_SETTINGS, ...readJson(SETTINGS_FILE, DEFAULT_SETTINGS) };
}

function updateSettings(partial) {
  const current = getSettings();
  const next = {
    ...current,
    ...partial,
    updatedAt: new Date().toISOString(),
  };
  writeJson(SETTINGS_FILE, next);
  return next;
}

function isSmtpConfigured(settings = getSettings()) {
  return Boolean(
    settings.smtpHost &&
      settings.smtpUser &&
      settings.smtpPass &&
      settings.fromEmail &&
      settings.toEmail
  );
}

function publicSettings(settings = getSettings()) {
  return {
    smtpHost: settings.smtpHost,
    smtpPort: settings.smtpPort,
    smtpSecure: settings.smtpSecure,
    smtpUser: settings.smtpUser,
    smtpPass: settings.smtpPass ? '••••••••' : '',
    hasSmtpPass: Boolean(settings.smtpPass),
    fromEmail: settings.fromEmail,
    fromName: settings.fromName,
    toEmail: settings.toEmail,
    updatedAt: settings.updatedAt,
    isConfigured: isSmtpConfigured(settings),
  };
}

module.exports = {
  getSettings,
  updateSettings,
  isSmtpConfigured,
  publicSettings,
  DEFAULT_SETTINGS,
};
