import mongoose from 'mongoose';
import { env } from './env.js';

let memoryServer = null;

export async function connectDatabase() {
  if (mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }

  let uri = env.MONGO_URI;

  if (env.USE_IN_MEMORY_DB || (!uri && env.NODE_ENV !== 'production')) {
    const { MongoMemoryServer } = await import('mongodb-memory-server');
    memoryServer = await MongoMemoryServer.create();
    uri = memoryServer.getUri('peoplecore_hrms');
    if (env.NODE_ENV !== 'test') {
      console.log('Connected to local in-memory MongoDB instance for development');
    }
  }

  if (!uri) {
    throw new Error('MONGO_URI is required when USE_IN_MEMORY_DB is disabled');
  }

  await mongoose.connect(uri);
  return mongoose.connection;
}

export async function disconnectDatabase() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
  if (memoryServer) {
    await memoryServer.stop();
    memoryServer = null;
  }
}

