import dns from 'dns';
import mongoose from 'mongoose';

let memoryServer = null;

/**
 * Connects to MongoDB using MONGO_URI, falling back to an in-memory MongoDB
 * instance in development/test when local MongoDB is unavailable.
 */
export async function connectDB() {
  const useMemory = process.env.USE_MEMORY_DB === 'true';
  const uri = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/chapsta';

  if (!useMemory) {
    try {
      if (uri.startsWith('mongodb+srv://')) {
        try {
          dns.setServers(['8.8.8.8', '1.1.1.1']);
        } catch {
          // ignore if DNS override is restricted
        }
      }
      await mongoose.connect(uri, { serverSelectionTimeoutMS: 5000 });
      console.log(`MongoDB connected: ${mongoose.connection.host}`);
      return mongoose.connection;
    } catch (err) {
      if (process.env.NODE_ENV === 'production') {
        throw err;
      }
      console.warn(`Local MongoDB unavailable (${err.message}). Starting in-memory MongoDB...`);
    }
  }

  const { MongoMemoryServer } = await import('mongodb-memory-server');
  memoryServer = await MongoMemoryServer.create();
  const memUri = memoryServer.getUri();
  await mongoose.connect(memUri);
  console.log('MongoDB connected (in-memory dev instance)');
  return mongoose.connection;
}

export async function disconnectDB() {
  await mongoose.disconnect();
  if (memoryServer) {
    await memoryServer.stop();
    memoryServer = null;
  }
}
