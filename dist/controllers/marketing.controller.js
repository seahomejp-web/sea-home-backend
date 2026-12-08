"use strict";
var __awaiter = (this && this.__awaiter) || function (thisArg, _arguments, P, generator) {
    function adopt(value) { return value instanceof P ? value : new P(function (resolve) { resolve(value); }); }
    return new (P || (P = Promise))(function (resolve, reject) {
        function fulfilled(value) { try { step(generator.next(value)); } catch (e) { reject(e); } }
        function rejected(value) { try { step(generator["throw"](value)); } catch (e) { reject(e); } }
        function step(result) { result.done ? resolve(result.value) : adopt(result.value).then(fulfilled, rejected); }
        step((generator = generator.apply(thisArg, _arguments || [])).next());
    });
};
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.sendBulkEmail = exports.listEmails = void 0;
const nodemailer_1 = __importDefault(require("nodemailer"));
const user_model_1 = __importDefault(require("../models/user.model"));
const company_model_1 = __importDefault(require("../models/company.model"));
const createTransporter = () => {
    const user = process.env.SMTP_USER;
    const pass = process.env.SMTP_PASS;
    if (!user || !pass)
        return null;
    const isProduction = process.env.NODE_ENV === 'production';
    const host = process.env.SMTP_HOST;
    const port = process.env.SMTP_PORT ? Number(process.env.SMTP_PORT) : undefined;
    const secure = String(process.env.SMTP_SECURE || '').toLowerCase() === 'true';
    const service = process.env.SMTP_SERVICE; // optional (e.g. "gmail")
    const transportOptions = host
        ? {
            host,
            port: port || (secure ? 465 : 587),
            secure,
            auth: { user, pass },
        }
        : {
            service: service || 'Gmail',
            auth: { user, pass },
        };
    if (!isProduction) {
        transportOptions.tls = { rejectUnauthorized: false };
    }
    return nodemailer_1.default.createTransport(transportOptions);
};
const getMailFrom = () => {
    return (process.env.SMTP_FROM ||
        process.env.MAIL_FROM ||
        (process.env.SMTP_USER ? `SeaHomeNet <${process.env.SMTP_USER}>` : 'SeaHomeNet <no-reply@seahomenet.com>'));
};
const normalizeEmail = (raw) => String(raw || '').trim().toLowerCase();
const listEmails = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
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
            : ['user'];
        const results = [];
        if (includeUsers) {
            const userFilter = { deletedAt: null };
            if (roles.length)
                userFilter.role = { $in: roles };
            if (onlyVerified)
                userFilter.isVerified = true;
            const users = yield user_model_1.default.find(userFilter).select('name email role createdAt').lean();
            for (const u of users) {
                const email = normalizeEmail(u.email);
                if (!email)
                    continue;
                results.push({ email, name: u.name, role: u.role, source: 'user' });
            }
        }
        if (includeCompanies) {
            const companies = yield company_model_1.default.find({}).select('name email companyEmails').lean();
            for (const c of companies) {
                const main = normalizeEmail(c.email);
                if (main)
                    results.push({ email: main, name: c.name, role: 'company', source: 'company' });
                if (includeCompanyEmails && Array.isArray(c.companyEmails)) {
                    for (const ce of c.companyEmails) {
                        const extra = normalizeEmail(ce === null || ce === void 0 ? void 0 : ce.email);
                        if (!extra)
                            continue;
                        results.push({ email: extra, name: c.name, role: 'company', source: 'companyEmail' });
                    }
                }
            }
        }
        // Deduplicate by email
        const dedupedMap = new Map();
        for (const r of results) {
            if (!r.email)
                continue;
            if (!dedupedMap.has(r.email))
                dedupedMap.set(r.email, r);
        }
        let deduped = Array.from(dedupedMap.values());
        if (search) {
            deduped = deduped.filter((r) => {
                return (r.email.includes(search) ||
                    String(r.name || '').toLowerCase().includes(search) ||
                    String(r.role || '').toLowerCase().includes(search));
            });
        }
        // Sort stable by email
        deduped.sort((a, b) => a.email.localeCompare(b.email));
        res.json({ success: true, data: deduped, total: deduped.length });
    }
    catch (err) {
        console.error('listEmails error:', err.message || err);
        res.status(500).json({ success: false, message: 'Failed to list emails' });
    }
});
exports.listEmails = listEmails;
const sendBulkEmail = (req, res) => __awaiter(void 0, void 0, void 0, function* () {
    var _a;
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
        const transporter = createTransporter();
        if (!transporter) {
            return res.status(400).json({
                success: false,
                message: 'Email service is not configured (missing SMTP_USER/SMTP_PASS)',
                code: 'EMAIL_NOT_CONFIGURED',
            });
        }
        // Build recipient list using same source as listEmails
        const roles = Array.isArray(audience === null || audience === void 0 ? void 0 : audience.roles) && audience.roles.length ? audience.roles : ['user'];
        const includeUsers = (audience === null || audience === void 0 ? void 0 : audience.includeUsers) !== false;
        const includeCompanies = (audience === null || audience === void 0 ? void 0 : audience.includeCompanies) !== false;
        const includeCompanyEmails = (audience === null || audience === void 0 ? void 0 : audience.includeCompanyEmails) === true;
        const onlyVerified = (audience === null || audience === void 0 ? void 0 : audience.onlyVerified) !== false;
        let recipients = [];
        if (testTo) {
            recipients = [normalizeEmail(testTo)];
        }
        else {
            // Users
            if (includeUsers) {
                const userFilter = { deletedAt: null };
                if (roles.length)
                    userFilter.role = { $in: roles };
                if (onlyVerified)
                    userFilter.isVerified = true;
                const users = yield user_model_1.default.find(userFilter).select('email').lean();
                recipients.push(...users.map((u) => normalizeEmail(u.email)).filter(Boolean));
            }
            // Companies
            if (includeCompanies) {
                const companies = yield company_model_1.default.find({}).select('email companyEmails').lean();
                for (const c of companies) {
                    const main = normalizeEmail(c.email);
                    if (main)
                        recipients.push(main);
                    if (includeCompanyEmails && Array.isArray(c.companyEmails)) {
                        for (const ce of c.companyEmails) {
                            const extra = normalizeEmail(ce === null || ce === void 0 ? void 0 : ce.email);
                            if (extra)
                                recipients.push(extra);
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
        // Send in small batches to avoid SMTP rate limits
        const batchSize = process.env.MARKETING_EMAIL_BATCH_SIZE ? Number(process.env.MARKETING_EMAIL_BATCH_SIZE) : 25;
        const delayMs = process.env.MARKETING_EMAIL_DELAY_MS ? Number(process.env.MARKETING_EMAIL_DELAY_MS) : 200;
        let sent = 0;
        const failures = [];
        for (let i = 0; i < recipients.length; i += batchSize) {
            const batch = recipients.slice(i, i + batchSize);
            // eslint-disable-next-line no-await-in-loop
            const results = yield Promise.allSettled(batch.map((to) => transporter.sendMail(Object.assign({ from: getMailFrom(), to, subject: safeSubject, html: safeHtml }, (safeText ? { text: safeText } : {})))));
            for (let j = 0; j < results.length; j++) {
                const r = results[j];
                const email = batch[j];
                if (r.status === 'fulfilled') {
                    sent += 1;
                }
                else {
                    failures.push({ email, error: String(((_a = r.reason) === null || _a === void 0 ? void 0 : _a.message) || r.reason || 'Unknown error') });
                }
            }
            // eslint-disable-next-line no-await-in-loop
            if (i + batchSize < recipients.length) {
                yield new Promise((resolve) => setTimeout(resolve, delayMs));
            }
        }
        res.json({
            success: true,
            data: {
                recipients: recipients.length,
                sent,
                failed: failures.length,
                failures: failures.slice(0, 50), // cap response size
            },
            message: testTo ? 'Test email sent' : 'Bulk email send completed',
        });
    }
    catch (err) {
        console.error('sendBulkEmail error:', err.message || err);
        res.status(500).json({ success: false, message: 'Failed to send bulk email' });
    }
});
exports.sendBulkEmail = sendBulkEmail;
