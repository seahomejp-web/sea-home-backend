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
exports.appendClientToGoogleSheet = appendClientToGoogleSheet;
const node_fetch_1 = __importDefault(require("node-fetch"));
const environment_config_1 = __importDefault(require("../config/environment.config"));
function redactUrl(url) {
    try {
        const u = new URL(url);
        return `${u.protocol}//${u.host}${u.pathname}`;
    }
    catch (_a) {
        return '(invalid url)';
    }
}
/**
 * Sends client data to a Google Apps Script webhook which appends it to a Sheet.
 * This is optional; if not configured, it does nothing.
 *
 * IMPORTANT: This should never break client creation if the webhook fails.
 */
function appendClientToGoogleSheet(row) {
    return __awaiter(this, void 0, void 0, function* () {
        const url = environment_config_1.default.GOOGLE_SHEETS_WEBHOOK_URL;
        if (!url)
            return;
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 7000);
        try {
            const res = yield (0, node_fetch_1.default)(url, {
                method: 'POST',
                headers: Object.assign({ 'Content-Type': 'application/json' }, (environment_config_1.default.GOOGLE_SHEETS_WEBHOOK_SECRET
                    ? { 'x-seahome-secret': environment_config_1.default.GOOGLE_SHEETS_WEBHOOK_SECRET }
                    : {})),
                body: JSON.stringify(row),
                signal: controller.signal,
            });
            if (!res.ok) {
                const text = yield res.text().catch(() => '');
                console.warn(`⚠️ Google Sheets webhook failed: ${res.status} ${res.statusText} (${redactUrl(url)})`, text ? `- ${text.slice(0, 300)}` : '');
                return;
            }
        }
        catch (err) {
            const isAbort = (err === null || err === void 0 ? void 0 : err.name) === 'AbortError';
            console.warn(`⚠️ Google Sheets webhook error${isAbort ? ' (timeout)' : ''} (${redactUrl(url)}):`, (err === null || err === void 0 ? void 0 : err.message) || err);
        }
        finally {
            clearTimeout(timeout);
        }
    });
}
