// Safe for live database: only creates missing indexes, never drops
import 'dotenv/config';
import { pathToFileURL } from 'node:url';
import mongoose from 'mongoose';
import * as M from '../models/index.js';

export async function createIndexes() {
  const failed = [];
  for (const [name, model] of Object.entries(M)) {
    try {
      await model.createCollection().catch((e) => { if (e.codeName !== 'NamespaceExists') throw e; });
      await model.createIndexes();
      console.log('OK  ', name);
    } catch (err) {
      failed.push(name);
      console.error('FAIL', name, err.message);
    }
  }
  if (failed.length) throw new Error(`Index creation failed: ${failed.join(', ')}`);
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    await mongoose.connect(process.env.MONGO_URI, { autoIndex: false });
    await createIndexes();
  } catch (err) {
    console.error(err.message);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
}
