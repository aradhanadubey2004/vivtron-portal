import mongoose from 'mongoose';

/**
 * Connect to MongoDB Atlas
 */
export async function connectMongoDB() {
  const uri = process.env.MONGODB_URI;

  if (!uri || uri.trim() === '' || process.env.DISABLE_MONGODB === 'true') {
    console.log('ℹ️ MongoDB Atlas connection skipped (using local SQLite database).');
    return;
  }

  if (uri.includes('<db_password>')) {
    console.log('⚠️ [MongoDB Atlas] Placeholder detected: Please replace <db_password> with your actual MongoDB Atlas password in server/.env');
    return;
  }

  try {
    const conn = await mongoose.connect(uri, {
      serverSelectionTimeoutMS: 5000,
    });
    console.log(`✅ [MongoDB Atlas] Connected successfully to host: ${conn.connection.host} (Database: ${conn.connection.name})`);
  } catch (error) {
    console.warn(`⚠️ [MongoDB Atlas] Connection notice: ${error.message}`);
    console.warn('💡 [How to fix MongoDB Atlas Whitelist]:');
    console.warn('   1. Go to MongoDB Atlas: https://cloud.mongodb.com/');
    console.warn('   2. Under Security in the left sidebar, click "Network Access".');
    console.warn('   3. Click "+ Add IP Address" -> choose "Allow Access From Anywhere" (0.0.0.0/0).');
    console.warn('   4. Click "Confirm". (Changes apply in ~1 minute).');
    console.warn('ℹ️ Unified Backend continues running safely with SQLite WAL mode.');
  }
}

export default mongoose;
