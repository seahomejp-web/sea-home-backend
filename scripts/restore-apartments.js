// Plain Node.js script (no ts-node) to restore apartments by clearing deletedAt.
// Safe to run in Azure App Service SSH where devDependencies are not installed.
//
// Usage:
//   node scripts/restore-apartments.js
//
// Requires env vars already configured in App Service:
//   AZURE_COSMOS_DB_CONNECTION_STRING or MONGO_URI, and DB_NAME

const mongoose = require('mongoose');

async function main() {
  const mongoURI =
    process.env.AZURE_COSMOS_DB_CONNECTION_STRING ||
    process.env.MONGO_URI ||
    'mongodb://localhost:27017/sea-home-net';

  const dbName = process.env.DB_NAME || 'sea-home-net';

  console.log('🛠️  Restoring apartments (clearing deletedAt)...');
  console.log('🔧 Connecting to database:', dbName);

  // Let the URI carry most options (tls/authMechanism/etc). We only supply dbName.
  await mongoose.connect(mongoURI, { dbName });

  const status = {
    readyState: mongoose.connection.readyState,
    dbName: mongoose.connection.db && mongoose.connection.db.databaseName,
    host: mongoose.connection.host,
    port: mongoose.connection.port,
  };
  console.log('✅ Connected:', status);

  const col = mongoose.connection.db.collection('apartments');

  const total = await col.countDocuments({});
  const withDeletedAt = await col.countDocuments({ deletedAt: { $ne: null } });
  console.log('📊 Total apartments:', total);
  console.log('📊 Apartments with deletedAt set:', withDeletedAt);

  if (withDeletedAt === 0) {
    console.log('✅ Nothing to restore.');
    await mongoose.disconnect();
    return;
  }

  const result = await col.updateMany({ deletedAt: { $ne: null } }, { $unset: { deletedAt: '' } });
  console.log('✅ Updated:', {
    matched: result.matchedCount,
    modified: result.modifiedCount,
  });

  const after = await col.countDocuments({ deletedAt: { $ne: null } });
  console.log('📊 Apartments with deletedAt set AFTER restore:', after);

  await mongoose.disconnect();
  console.log('🔌 Done.');
}

main().catch((err) => {
  console.error('❌ Restore failed:', err && err.message ? err.message : err);
  process.exitCode = 1;
  try {
    mongoose.disconnect();
  } catch {}
});

