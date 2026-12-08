import fetch from 'node-fetch';
import config from '../config/environment.config';

export type GoogleSheetsClientRow = {
  agentId: string;
  clientId: string;
  name: string;
  email: string;
  phone?: string;
  visaType?: string;
  createdAt: string; // ISO
};

function redactUrl(url: string) {
  try {
    const u = new URL(url);
    return `${u.protocol}//${u.host}${u.pathname}`;
  } catch {
    return '(invalid url)';
  }
}

/**
 * Sends client data to a Google Apps Script webhook which appends it to a Sheet.
 * This is optional; if not configured, it does nothing.
 *
 * IMPORTANT: This should never break client creation if the webhook fails.
 */
export async function appendClientToGoogleSheet(row: GoogleSheetsClientRow): Promise<void> {
  const url = config.GOOGLE_SHEETS_WEBHOOK_URL;
  if (!url) return;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 7000);

  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(config.GOOGLE_SHEETS_WEBHOOK_SECRET
          ? { 'x-seahome-secret': config.GOOGLE_SHEETS_WEBHOOK_SECRET }
          : {}),
      },
      body: JSON.stringify(row),
      signal: controller.signal as any,
    });

    if (!res.ok) {
      const text = await res.text().catch(() => '');
      console.warn(
        `⚠️ Google Sheets webhook failed: ${res.status} ${res.statusText} (${redactUrl(url)})`,
        text ? `- ${text.slice(0, 300)}` : ''
      );
      return;
    }
  } catch (err: any) {
    const isAbort = err?.name === 'AbortError';
    console.warn(
      `⚠️ Google Sheets webhook error${isAbort ? ' (timeout)' : ''} (${redactUrl(url)}):`,
      err?.message || err
    );
  } finally {
    clearTimeout(timeout);
  }
}

