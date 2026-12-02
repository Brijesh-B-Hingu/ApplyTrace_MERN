import mongoose from 'mongoose';

export async function connectDB(uri) {
  // Fail fast (5s) with a readable message when MongoDB is not running.
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 5000 });
  console.log(`MongoDB connected: ${mongoose.connection.host}/${mongoose.connection.name}`);
}
