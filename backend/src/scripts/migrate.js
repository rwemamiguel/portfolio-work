import 'dotenv/config';
import mongoose from 'mongoose';

// Copies every collection from a source MongoDB (for example an old Atlas cluster)
// into the database configured by MONGODB_URI (for example local MongoDB).
//
// Usage:
//   1. Set MONGODB_SOURCE_URI=mongodb+srv://... in backend/.env
//   2. Optional: MIGRATE_DROP=true to drop each target collection before copying.
//   3. Run: npm run migrate
//
// Safe to run again: documents are upserted by _id and indexes are recreated if missing.
// The target database is never dropped as a whole - only collections that exist in the
// source are touched, and only when MIGRATE_DROP=true.

const targetUri = process.env.MONGODB_URI;
const sourceUri = process.env.MONGODB_SOURCE_URI;
const dropTarget = process.argv.includes('--drop') || /^(1|true|yes)$/i.test(process.env.MIGRATE_DROP || '');

if (!targetUri) {
  console.error('MONGODB_URI is missing. Set it in backend/.env first.');
  process.exit(1);
}
if (!sourceUri) {
  console.error('MONGODB_SOURCE_URI is missing. Set it in backend/.env to the database you want to copy from.');
  console.error('Example: MONGODB_SOURCE_URI=mongodb+srv://user:pass@cluster.mongodb.net/old_portfolio');
  process.exit(1);
}
if (sourceUri === targetUri) {
  console.error('MONGODB_SOURCE_URI and MONGODB_URI are identical. Refusing to copy a database onto itself.');
  process.exit(1);
}

const source = mongoose.createConnection(sourceUri, { serverSelectionTimeoutMS: 15000 });
const target = mongoose.createConnection(targetUri, { serverSelectionTimeoutMS: 15000 });

function redact(uri) {
  return String(uri).replace(/\/\/([^:@/]+):([^@/]+)@/, '//$1:****@');
}

const INDEX_OPTIONS = [
  'name',
  'unique',
  'sparse',
  'expireAfterSeconds',
  'partialFilterExpression',
  'collation',
  'wildcardProjection',
  'hidden',
  'weights',
  'default_language',
  'language_override',
];

async function copyCollection(sourceDb, targetDb, name) {
  const src = sourceDb.collection(name);
  const dst = targetDb.collection(name);

  if (dropTarget) {
    try {
      await dst.drop();
    } catch (err) {
      if (err.code !== 26) throw err; // 26 = NamespaceNotFound
    }
  }

  const sourceCount = await src.countDocuments();
  let copied = 0;
  let batch = [];

  async function flush() {
    if (batch.length === 0) return;
    await dst.bulkWrite(
      batch.map(function (doc) {
        return { replaceOne: { filter: { _id: doc._id }, replacement: doc, upsert: true } };
      }),
      { ordered: false }
    );
    copied += batch.length;
    batch = [];
  }

  const cursor = src.find({});
  for await (const doc of cursor) {
    batch.push(doc);
    if (batch.length >= 500) await flush();
  }
  await flush();

  // Recreate secondary indexes (unique, TTL, text, compound, etc.) with the same names.
  const indexes = await src.indexes();
  let indexCount = 0;
  for (const index of indexes) {
    if (index.name === '_id_') continue;
    const options = {};
    INDEX_OPTIONS.forEach(function (key) {
      if (index[key] !== undefined) options[key] = index[key];
    });
    try {
      await dst.createIndex(index.key, options);
      indexCount += 1;
    } catch (err) {
      console.warn('  ! index ' + index.name + ' on ' + name + ' skipped: ' + err.message);
    }
  }

  console.log('  ' + name + ': copied ' + copied + '/' + sourceCount + ' documents, ' + indexCount + ' indexes');
  return copied;
}

async function main() {
  console.log('Source: ' + redact(sourceUri));
  console.log('Target: ' + redact(targetUri));
  if (dropTarget) console.log('MIGRATE_DROP is enabled: target collections that exist in the source will be dropped first.');

  await Promise.all([source.asPromise(), target.asPromise()]);
  const sourceDb = source.db;
  const targetDb = target.db;

  const infos = await sourceDb.listCollections({}, { nameOnly: true }).toArray();
  const names = infos
    .map(function (info) { return info.name; })
    .filter(function (name) { return !name.startsWith('system.'); })
    .sort();

  if (names.length === 0) {
    console.log('Source database has no collections. Nothing to migrate.');
    return;
  }

  let total = 0;
  for (const name of names) {
    total += await copyCollection(sourceDb, targetDb, name);
  }
  console.log('Migration complete: ' + total + ' documents across ' + names.length + ' collections.');
}

main()
  .catch(function (err) {
    console.error('Migration failed: ' + err.message);
    process.exitCode = 1;
  })
  .finally(async function () {
    await Promise.allSettled([source.close(), target.close()]);
  });
