// Starts the real server: connect to MongoDB first, then listen for requests.
import app from './app.js';
import { config } from './config/env.js';
import { connectDB } from './config/db.js';

try {
  await connectDB(config.mongoUri);
  app.listen(config.port, () => console.log(`API running on http://localhost:${config.port} (${config.env})`));
} catch (err) {
  console.error('Could not start the server:', err.message);
  console.error('Is MongoDB running, and is MONGODB_URI in server/.env correct?');
  process.exit(1);
}
