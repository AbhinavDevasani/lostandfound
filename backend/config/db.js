import './env.js';
import mongoose from 'mongoose';

let memoryServer = null;

export const connectDB = async () => {
  let uri = process.env.MONGO_URI?.trim();

  if (!uri) {
    const { MongoMemoryServer } = await import('mongodb-memory-server');
    memoryServer = await MongoMemoryServer.create();
    uri = memoryServer.getUri();
    console.log('[DB] MONGO_URI not set — started mongodb-memory-server for local execution.');
  } else {
    console.log('[DB] Using MONGO_URI from backend/.env');
  }

  try {
    const conn = await mongoose.connect(uri);
    console.log(`[DB] MongoDB Connected: ${conn.connection.host} (db: ${conn.connection.name})`);
    return conn;
  } catch (error) {
    console.error(`[DB] Connection error: ${error.message}`);
    throw error;
  }
};

export const disconnectDB = async () => {
  await mongoose.disconnect();
  if (memoryServer) {
    await memoryServer.stop();
    memoryServer = null;
  }
};
