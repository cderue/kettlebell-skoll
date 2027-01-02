import { Collection, Db, MongoClient } from 'mongodb';
import { SessionRecord } from './models';

const uri = process.env.MONGODB_URI;
const dbName = process.env.MONGODB_DB_NAME ?? 'snatch-monitor';
const collectionName = process.env.MONGODB_COLLECTION ?? 'sessions';

let clientPromise: Promise<MongoClient> | null = null;
let indexPromise: Promise<void> | null = null;

function getClient(): Promise<MongoClient> {
  if (!uri) {
    throw new Error('Missing MONGODB_URI environment variable');
  }

  if (!clientPromise) {
    clientPromise = MongoClient.connect(uri, {
      maxPoolSize: 10,
    });
  }

  return clientPromise;
}

export async function getDb(): Promise<Db> {
  const client = await getClient();
  return client.db(dbName);
}

export async function getSessionsCollection(): Promise<Collection<SessionRecord>> {
  const db = await getDb();
  const collection = db.collection<SessionRecord>(collectionName);

  if (!indexPromise) {
    indexPromise = collection.createIndex({ id: 1 }, { unique: true }).then(() => undefined);
  }

  await indexPromise;
  return collection;
}
