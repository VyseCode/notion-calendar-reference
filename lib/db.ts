import mongoose from "mongoose";
import { env } from "./env";

type Cache = { conn: Promise<typeof mongoose> | null };
const globalCache = globalThis as unknown as { __daypageMongoose?: Cache };
const cache: Cache = globalCache.__daypageMongoose ?? { conn: null };
globalCache.__daypageMongoose = cache;

export async function connectDB(): Promise<typeof mongoose> {
  if (cache.conn) return cache.conn;
  const uri = env().MONGODB_URI;
  cache.conn = mongoose.connect(uri, { bufferCommands: false, maxPoolSize: 20 }).catch((err) => {
    cache.conn = null;
    throw err;
  });
  return cache.conn;
}

export function dbName(): string {
  return mongoose.connection.name || "";
}
