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

const patterns = [
  /mongodb:\/\/[^\s"'`]+@?[^\s"'`]*cosmos\.azure\.com[^\s"'`]*/gi,
  /mongodb\+srv:\/\/[^\s"'`]+/gi,
  /mongodb:\/\/[^/\s"'`]+:[^@\s"'`]+@[^\s"'`]+/gi,
  /DefaultEndpointsProtocol=https;AccountName=[^;\s"'`]+;AccountKey=[^;\s"'`]+;EndpointSuffix=core\.windows\.net/gi,
];

let changed = 0;
for (const file of walk(root)) {
  const rel = path.relative(root, file);
  if (rel === '.env') continue;
  let text;
  try {
    text = fs.readFileSync(file, 'utf8');
  } catch {
    continue;
  }

  let next = text;
  next = next.replace(patterns[0], 'mongodb://127.0.0.1:27017');
  next = next.replace(patterns[1], 'mongodb://127.0.0.1:27017');
  next = next.replace(patterns[2], 'mongodb://127.0.0.1:27017');
  next = next.replace(
    patterns[3],
    'DefaultEndpointsProtocol=https;AccountName=YOUR_ACCOUNT;AccountKey=YOUR_KEY;EndpointSuffix=core.windows.net'
  );

  if (next !== text) {
    fs.writeFileSync(file, next);
    changed += 1;
    console.log('scrubbed', rel);
  }
}

console.log('files_changed', changed);
