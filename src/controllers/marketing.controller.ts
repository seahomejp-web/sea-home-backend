import { RequestHandler } from 'express';
import User from '../models/user.model';
import Company from '../models/company.model';

type AudienceRole = 'user' | 'company' | 'admin' | 'agent' | 'furniture_vendor' | 'marketing';

const normalizeEmail = (raw: unknown) => String(raw || '').trim().toLowerCase();

export const listEmails: RequestHandler = async (req, res) => {
  try {
    const search = String(req.query.search || '').trim().toLowerCase();
    const rolesParam = String(req.query.roles || '').trim();
    const includeUsers = String(req.query.includeUsers || 'true').toLowerCase() !== 'false';
    const includeCompanies = String(req.query.includeCompanies || 'true').toLowerCase() !== 'false';
    const includeCompanyEmails = String(req.query.includeCompanyEmails || 'false').toLowerCase() === 'true';
    const onlyVerified = String(req.query.onlyVerified || 'true').toLowerCase() !== 'false';

    const roles = rolesParam
      ? rolesParam
          .split(',')
          .map((r) => r.trim())
          .filter(Boolean)
      : (['user'] as AudienceRole[]);

    const results: Array<{ email: string; name?: string; role?: string; source: 'user' | 'company' | 'companyEmail' }> = [];

    if (includeUsers) {
      const userFilter: any = { deletedAt: null };
      if (roles.length) userFilter.role = { $in: roles };
      if (onlyVerified) userFilter.isVerified = true;

      const users = await User.find(userFilter).select('name email role createdAt').lean();
      for (const u of users) {
        const email = normalizeEmail((u as any).email);
        if (!email) continue;
        results.push({ email, name: (u as any).name, role: (u as any).role, source: 'user' });
      }
    }

    if (includeCompanies) {
      const companies = await Company.find({}).select('name email companyEmails').lean();
      for (const c of companies) {
        const main = normalizeEmail((c as any).email);
        if (main) results.push({ email: main, name: (c as any).name, role: 'company', source: 'company' });

        if (includeCompanyEmails && Array.isArray((c as any).companyEmails)) {
          for (const ce of (c as any).companyEmails) {
            const extra = normalizeEmail(ce?.email);
            if (!extra) continue;
            results.push({ email: extra, name: (c as any).name, role: 'company', source: 'companyEmail' });
          }
        }
      }
    }

    // Deduplicate by email
    const dedupedMap = new Map<string, { email: string; name?: string; role?: string; source: string }>();
    for (const r of results) {
      if (!r.email) continue;
      if (!dedupedMap.has(r.email)) dedupedMap.set(r.email, r as any);
    }
    let deduped = Array.from(dedupedMap.values());

    if (search) {
      deduped = deduped.filter((r) => {
        return (
          r.email.includes(search) ||
          String(r.name || '').toLowerCase().includes(search) ||
          String(r.role || '').toLowerCase().includes(search)
        );
      });
    }

    // Sort stable by email
    deduped.sort((a, b) => a.email.localeCompare(b.email));

    res.json({ success: true, data: deduped, total: deduped.length });
  } catch (err: any) {
    console.error('listEmails error:', err.message || err);
    res.status(500).json({ success: false, message: 'Failed to list emails' });
  }
};

export const sendBulkEmail: RequestHandler = async (req, res) => {
  try {
    const { subject, html, text, audience, testTo } = req.body || {};

    const safeSubject = String(subject || '').trim();
    const safeHtml = String(html || '').trim();
    const safeText = text != null ? String(text) : undefined;

    if (!safeSubject) {
      return res.status(400).json({ success: false, message: 'Subject is required' });
    }
    if (!safeHtml) {
      return res.status(400).json({ success: false, message: 'HTML body is required' });
    }

    // Build recipient list using same source as listEmails
    const roles: AudienceRole[] = Array.isArray(audience?.roles) && audience.roles.length ? audience.roles : ['user'];
    const includeUsers = audience?.includeUsers !== false;
    const includeCompanies = audience?.includeCompanies !== false;
    const includeCompanyEmails = audience?.includeCompanyEmails === true;
    const onlyVerified = audience?.onlyVerified !== false;

    let recipients: string[] = [];

    if (testTo) {
      recipients = [normalizeEmail(testTo)];
    } else {
      // Users
      if (includeUsers) {
        const userFilter: any = { deletedAt: null };
        if (roles.length) userFilter.role = { $in: roles };
        if (onlyVerified) userFilter.isVerified = true;
        const users = await User.find(userFilter).select('email').lean();
        recipients.push(...users.map((u: any) => normalizeEmail(u.email)).filter(Boolean));
      }

      // Companies
      if (includeCompanies) {
        const companies = await Company.find({}).select('email companyEmails').lean();
        for (const c of companies as any[]) {
          const main = normalizeEmail(c.email);
          if (main) recipients.push(main);
          if (includeCompanyEmails && Array.isArray(c.companyEmails)) {
            for (const ce of c.companyEmails) {
              const extra = normalizeEmail(ce?.email);
              if (extra) recipients.push(extra);
            }
          }
        }
      }

      // Dedupe
      recipients = Array.from(new Set(recipients)).filter(Boolean);
    }

    const maxRecipients = process.env.MARKETING_EMAIL_MAX_RECIPIENTS
      ? Number(process.env.MARKETING_EMAIL_MAX_RECIPIENTS)
      : 500;

    if (!testTo && recipients.length > maxRecipients) {
      return res.status(400).json({
        success: false,
        message: `Too many recipients (${recipients.length}). Increase MARKETING_EMAIL_MAX_RECIPIENTS or narrow the audience.`,
        code: 'TOO_MANY_RECIPIENTS',
        recipients: recipients.length,
        maxRecipients,
      });
    }

    // Email delivery is handled by the frontend mail service; return resolved recipients & content
    res.json({
      success: true,
      data: {
        recipients: recipients.length,
        recipientEmails: recipients,
        subject: safeSubject,
        html: safeHtml,
        ...(safeText ? { text: safeText } : {}),
        sent: 0,
        failed: 0,
        failures: [],
      },
      message: 'Recipients resolved for frontend email delivery',
    });
  } catch (err: any) {
    console.error('sendBulkEmail error:', err.message || err);
    res.status(500).json({ success: false, message: 'Failed to send bulk email' });
  }
};

