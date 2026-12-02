// Reads configuration ONLY from environment variables (server/.env in development).
import dotenv from 'dotenv';
dotenv.config({ quiet: true }); // does not override variables that are already set (tests rely on this)

const env = process.env.NODE_ENV || 'development';
const isProd = env === 'production';

const missing = ['MONGODB_URI', 'JWT_SECRET'].filter((name) => !process.env[name]);
if (missing.length) {
  throw new Error(`Missing environment variable(s): ${missing.join(', ')}. Copy server/.env.example to server/.env and fill them in.`);
}
if (process.env.JWT_SECRET.length < 16) {
  throw new Error('JWT_SECRET must be at least 16 characters long.');
}
if (isProd && process.env.JWT_SECRET.startsWith('change-me')) {
  throw new Error('Set a real JWT_SECRET in production.');
}

export const config = {
  env,
  isProd,
  port: Number(process.env.PORT) || 5000,
  mongoUri: process.env.MONGODB_URI,
  jwtSecret: process.env.JWT_SECRET,
  jwtExpiresDays: Number(process.env.JWT_EXPIRES_DAYS) || 7,
  clientUrl: process.env.CLIENT_URL || 'http://localhost:5173',
  // 'lax' works when client and API share a site (dev proxy). Use 'none' for cross-site production hosting.
  cookieSameSite: process.env.COOKIE_SAME_SITE || 'lax',
};
