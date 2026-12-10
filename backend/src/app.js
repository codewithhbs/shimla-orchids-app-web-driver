
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import compression from 'compression';
import { env } from './config/env.js';
import { limiter } from './middlewares/rateLimit.js';
import { notFound, errorHandler } from './middlewares/error.js';
import { mountBullBoard } from './routes/bullBoard.js';
import routes from './routes/index.js';

export const app = express();

app.set('trust proxy', env.TRUST_PROXY);

mountBullBoard(app);

app.use(helmet());
app.use(cors({ origin: env.origins, credentials: true }));
app.use(compression());

// Normal request logs
app.use((req, res, next) => {
  const start = Date.now();

  console.log(`➡️  ${req.method} ${req.originalUrl}`);

  if (Object.keys(req.query).length) {
    console.log('Query:', req.query);
  }

  res.on('finish', () => {
    console.log(
      `⬅️  ${req.method} ${req.originalUrl} | ${res.statusCode} | ${Date.now() - start}ms`
    );
  });

  next();
});

// rawBody is needed for Razorpay webhook signature check
app.use(express.json({
  limit: '1mb',
  verify: (req, res, buf) => {
    req.rawBody = buf;
  },
}));

app.use(express.urlencoded({ extended: true, limit: '1mb' }));

app.use('/api/v1', limiter('api'), routes);

app.use(notFound);
app.use(errorHandler);
