interface SmtpEnvironment {
  [key: string]: string | undefined;
  SMTP_USER?: string;
  SMTP_PASS?: string;
  GOOGLE_EMAIL?: string;
  GOOGLE_APP_PASSWORD?: string;
  SMTP_HOST?: string;
  SMTP_PORT?: string;
  SMTP_SECURE?: string;
  SMTP_SERVICE?: string;
}

export const resolveSmtpConfig = (env: SmtpEnvironment) => {
  const user = String(env.SMTP_USER || env.GOOGLE_EMAIL || '').trim();
  const pass = String(env.SMTP_PASS || env.GOOGLE_APP_PASSWORD || '')
    .replace(/\s+/g, '')
    .trim();

  return {
    user,
    pass,
    host: String(env.SMTP_HOST || '').trim(),
    port: env.SMTP_PORT ? Number(env.SMTP_PORT) : undefined,
    secure:
      env.SMTP_SECURE !== undefined && env.SMTP_SECURE !== ''
        ? String(env.SMTP_SECURE).toLowerCase() === 'true'
        : undefined,
    service: String(env.SMTP_SERVICE || '').trim(),
  };
};
