// The Express app. It is exported WITHOUT calling listen() so tests (Supertest) can use it.
//
// Request flow:  browser -> security middleware -> body/cookie parsers -> route
//                -> protect (JWT cookie check) -> controller -> MongoDB -> JSON response
//                Any error (thrown anywhere) ends up in errorHandler.
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import { config } from './config/env.js';
import { apiLimiter } from './middleware/rateLimit.js';
import { errorHandler, notFound } from './middleware/errorHandler.js';
import authRoutes from './routes/authRoutes.js';
import applicationRoutes from './routes/applicationRoutes.js';
import interviewRoutes from './routes/interviewRoutes.js';
import reminderRoutes from './routes/reminderRoutes.js';
import dashboardRoutes from './routes/dashboardRoutes.js';
import adminRoutes from './routes/adminRoutes.js';

const app = express();

if (config.isProd) app.set('trust proxy', 1); // needed for correct client IPs behind a hosting proxy

app.use(helmet()); // safe default security headers
app.use(cors({ origin: config.clientUrl, credentials: true })); // only our React app may call the API with cookies
app.use(express.json({ limit: '100kb' }));
app.use(cookieParser());
app.use('/api', apiLimiter);

app.get('/api/health', (req, res) => res.json({ status: 'ok' }));
app.use('/api/auth', authRoutes);
app.use('/api/applications', applicationRoutes);
app.use('/api/interviews', interviewRoutes);
app.use('/api/reminders', reminderRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/admin', adminRoutes);

app.use(notFound);
app.use(errorHandler);

export default app;
