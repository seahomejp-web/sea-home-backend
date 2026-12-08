const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');

function walk(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (['node_modules', '.git', 'uploads', 'dist'].includes(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else out.push(full);
  }
  return out;
}

const credMongo = /mongodb(?:\+srv)?:\/\/[^/\s"'`]+:[^@\s"'`]+@/i;
const accountKey = /AccountKey=[A-Za-z0-9+/=]{16,}/;

const hits = [];
for (const file of walk(root)) {
  const rel = path.relative(root, file);
  if (rel === '.env' || rel.replace(/\\/g, '/').endsWith('scripts/verify-no-creds.js') || rel.replace(/\\/g, '/').endsWith('scripts/scrub-secrets-for-push.js')) continue;
  let text;
  try {
    text = fs.readFileSync(file, 'utf8');
  } catch {
    continue;
  }
  if (credMongo.test(text) || accountKey.test(text)) hits.push(rel);
}

console.log('credential_hits', hits.length);
for (const h of hits) console.log(h);
process.exit(hits.length ? 1 : 0);
