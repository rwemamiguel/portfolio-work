import mongoose from 'mongoose';

// Connects once at startup. Mongoose keeps an internal connection pool,
// so every route can just use the models without opening connections itself.
export async function connectDb() {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    throw new Error('MONGODB_URI is missing. Copy .env.example to .env and fill it in.');
  }
  mongoose.set('strictQuery', true);
  await mongoose.connect(uri);
  console.log('MongoDB connected');
}
