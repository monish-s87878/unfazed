import mongoose from 'mongoose';

let connected = false;

export async function connectMongoDB(): Promise<boolean> {
  const uri = process.env.MONGO_URI?.trim();
  if (!uri) {
    return false;
  }

  if (connected && mongoose.connection.readyState === 1) {
    return true;
  }

  await mongoose.connect(uri, {
    serverSelectionTimeoutMS: 8000,
  });
  connected = true;
  console.log('Connected to MongoDB via Mongoose');
  return true;
}

export function isMongoConnected(): boolean {
  return connected && mongoose.connection.readyState === 1;
}
