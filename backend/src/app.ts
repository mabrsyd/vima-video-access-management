import express, { Request, Response, NextFunction } from 'express';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import { env } from './config/env';
import { errorHandler } from './middleware/error';
import { apiRateLimiter } from './middleware/rateLimit';
import { NotFoundError, ForbiddenError } from './lib/errors';

// Import Route Modules
import authRoutes from './modules/auth/auth.routes';
import customersRoutes from './modules/customers/customers.routes';
import videosRoutes from './modules/videos/videos.routes';
import requestsRoutes from './modules/requests/requests.routes';
import grantsRoutes from './modules/grants/grants.routes';
import streamRoutes from './modules/stream/stream.routes';
import adminRoutes from './modules/admin/admin.routes';

const app = express();

// 1. Basic Security & Headers
app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' }
  })
);

// 2. CORS
const configuredOrigins = env.CORS_ORIGIN.split(',')
  .map((o) => o.trim())
  .filter(Boolean);
const allowedOrigins =
  env.NODE_ENV === 'production'
    ? configuredOrigins
    : Array.from(new Set([...configuredOrigins, 'http://localhost:3000', 'http://127.0.0.1:3000']));

app.use(
  cors({
    origin: (origin, callback) => {
      // Allow requests with no origin (like mobile apps, curl, or same-origin rewrites)
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(new ForbiddenError('Permintaan CORS dari origin ini tidak diizinkan.'));
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'Range', 'X-Requested-With']
  })
);

// 3. Body & Cookie Parsing
app.use(cookieParser());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// 4. CSRF / Origin Validation for State-Changing Requests (POST, PATCH, PUT, DELETE)
app.use((req: Request, res: Response, next: NextFunction) => {
  const isMutation = ['POST', 'PATCH', 'PUT', 'DELETE'].includes(req.method);
  const origin = req.headers.origin || req.headers.referer;

  if (isMutation && origin && env.NODE_ENV === 'production') {
    const isAllowed = allowedOrigins.some((allowed) => origin.startsWith(allowed));
    if (!isAllowed) {
      return next(new ForbiddenError('CSRF Protection: Origin request tidak sah.'));
    }
  }

  next();
});

// 5. Health Check Endpoint
app.get('/api/health', (req: Request, res: Response) => {
  return res.status(200).json({
    status: 'ok',
    environment: env.NODE_ENV,
    timestamp: new Date().toISOString()
  });
});

// 6. Mount API Routes (with global rate limit)
app.use('/api', apiRateLimiter);
app.use('/api/auth', authRoutes);
app.use('/api/customers', customersRoutes);
app.use('/api/videos', videosRoutes);
app.use('/api/requests', requestsRoutes);
app.use('/api/grants', grantsRoutes);
app.use('/api/stream', streamRoutes);
app.use('/api/admin', adminRoutes);

// 7. 404 Handler
app.use((req: Request, res: Response, next: NextFunction) => {
  next(new NotFoundError(`Endpoint tidak ditemukan: ${req.method} ${req.originalUrl}`));
});

// 8. Global Error Handler
app.use(errorHandler);

export default app;
