import { experience, expansion } from './modules/expansion/routes.js';
import { customerRoutes, crmRoutes } from './modules/customers/routes.js';
import { securityRoutes } from './modules/security/routes.js';
import { financeRoutes } from './modules/payments/refunds.js';
import { supplyRoutes } from './modules/supply/routes.js';
import { peopleRoutes, analysisRoutes } from './modules/management/routes.js';
import express, { type ErrorRequestHandler } from 'express';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import { randomUUID } from 'node:crypto';
import { ZodError } from 'zod';
import { existsSync } from 'node:fs';
import path from 'node:path';
import type { Database } from './shared/transactions/database.js';
import { env, projectRoot } from './config/env.js';
import { AppError } from './shared/errors/app-error.js';
import { authenticate, passwordChanged, requirePermission } from './shared/authorization/auth.js';
import { authRoutes } from './modules/auth/routes.js';
import { userRoutes } from './modules/users-and-roles/routes.js';
import { shiftRoutes } from './modules/shifts/routes.js';
import { publicContentRoutes, contentRoutes } from './modules/restaurant-content/routes.js';
import { omakaseRoutes, publicOmakaseRoutes } from './modules/omakase/routes.js';
import { publicReservationRoutes, reservationRoutes } from './modules/reservations/routes.js';
import { publicReviewRoutes, reviewRoutes } from './modules/reviews/routes.js';
import { floorRoutes } from './modules/tables-and-devices/routes.js';
import { menuRoutes } from './modules/menu/routes.js';
import { recipeRoutes } from './modules/recipes/routes.js';
import { inventoryRoutes } from './modules/inventory/routes.js';
import { sessionRoutes } from './modules/dining-sessions/routes.js';
import { orderRoutes } from './modules/orders/routes.js';
import { serviceRoutes } from './modules/service-requests/routes.js';
import { guestRoutes, qrRoutes } from './modules/qr-ordering/routes.js';
import { kitchenRoutes } from './modules/kitchen/routes.js';
import { paymentRoutes } from './modules/payments/routes.js';
import { invoiceRoutes } from './modules/invoices/routes.js';
import { reportRoutes } from './modules/reports/routes.js';
import { realtime } from './modules/realtime/routes.js';

export function createApp(db: Database, options: { origin?: string } = {}) {
  const app = express();
  app.disable('x-powered-by');
  if (env.TRUST_PROXY_HOPS) app.set('trust proxy', env.TRUST_PROXY_HOPS);
  app.use(helmet({ contentSecurityPolicy: { directives: { mediaSrc: ["'self'", 'blob:'] } } }));
  app.use((req, res, next) => {
    req.requestId = randomUUID();
    res.setHeader('X-Request-Id', req.requestId);
    next();
  });
  app.use('/api', (_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store');
    next();
  });
  app.use('/api/v1/customers/experience/plans/album', express.json({ limit: '78kb' }));
  app.use('/api/v1/public/reviews', express.json({ limit: '320kb' }));
  app.use('/api/v1/supply', express.json({ limit: '128kb' }));
  app.use(express.json({ limit: '32kb' }));
  app.use(cookieParser());
  app.use('/api', (req, _res, next) => {
    if (
      !['GET', 'HEAD', 'OPTIONS'].includes(req.method) &&
      req.get('Origin') !== (options.origin ?? env.APP_ORIGIN)
    )
      throw new AppError(403, 'ORIGIN_REJECTED', 'Nguồn yêu cầu không hợp lệ.');
    next();
  });
  app.get('/api/v1/health', async (_req, res) => {
    await db.query('SELECT 1');
    res.json({ status: 'ok', service: 'nhatlee-api' });
  });
  app.use('/api/v1/public', publicContentRoutes(db));
  app.use('/api/v1/customers/experience', experience(db));
  app.use('/api/v1/customers', customerRoutes(db));
  const live = realtime(db);
  app.use('/api/v1/public/qr', live.guests);
  app.use('/api/v1/public/qr', guestRoutes(db));
  app.use('/api/v1/public/omakase', publicOmakaseRoutes(db));
  app.use('/api/v1/public/reservations', publicReservationRoutes(db));
  app.use('/api/v1/public/reviews', publicReviewRoutes(db));
  app.use('/api/v1/auth', authRoutes(db));
  const internal = express.Router();
  internal.use(authenticate(db), passwordChanged);
  internal.use(live.staff);
  internal.use('/expansion', expansion(db));
  internal.use('/crm', crmRoutes(db));
  internal.use('/security', securityRoutes(db));
  internal.use('/finance', financeRoutes(db));
  internal.use('/supply', supplyRoutes(db));
  internal.use('/people', peopleRoutes(db));
  internal.use('/analysis', analysisRoutes(db));
  internal.use('/users', userRoutes(db));
  internal.use('/shifts', shiftRoutes(db));
  internal.use('/floor', floorRoutes(db));
  internal.use('/menu', menuRoutes(db));
  internal.use('/recipes', recipeRoutes(db));
  internal.use('/inventory', inventoryRoutes(db));
  internal.use('/omakase', omakaseRoutes(db));
  internal.use('/reservations', reservationRoutes(db));
  internal.use('/sessions', sessionRoutes(db));
  internal.use('/orders', orderRoutes(db));
  internal.use('/service', serviceRoutes(db));
  internal.use('/qr', qrRoutes(db));
  internal.use('/kitchen', kitchenRoutes(db));
  internal.use('/payments', paymentRoutes(db));
  internal.use('/invoices', invoiceRoutes(db));
  internal.use('/reports', reportRoutes(db));
  internal.use('/content', contentRoutes(db));
  internal.use('/reviews', reviewRoutes(db));
  internal.get('/audit', requirePermission('audit.read'), async (_req, res) =>
    res.json({
      entries: await db.query('SELECT * FROM audit_log ORDER BY created_at DESC,id DESC LIMIT 100'),
    }),
  );
  app.use('/api/v1', internal);
  app.use('/api', (_req, _res, next) =>
    next(new AppError(404, 'NOT_FOUND', 'Không tìm thấy API.')),
  );
  const webRoot = path.join(projectRoot, 'apps/web/dist');
  if (existsSync(path.join(webRoot, 'index.html'))) {
    app.use(express.static(webRoot));
    app.get('/{*path}', (_req, res) => res.sendFile(path.join(webRoot, 'index.html')));
  }
  const errors: ErrorRequestHandler = (error, req, res, _next) => {
    if (error?.message === 'INSUFFICIENT_BATCH')
      error = new AppError(409, 'INSUFFICIENT_BATCH', 'Không đủ hàng còn hạn sử dụng.');
    if (error instanceof ZodError) {
      res.status(422).json({
        error: {
          code: 'VALIDATION_ERROR',
          message: error.issues[0]?.message ?? 'Dữ liệu không hợp lệ.',
          requestId: req.requestId,
        },
      });
      return;
    }
    if (error?.code === '23505') {
      res.status(409).json({
        error: {
          code: 'ALREADY_EXISTS',
          message: 'Mã hoặc tên đăng nhập đã tồn tại.',
          requestId: req.requestId,
        },
      });
      return;
    }
    if (error?.type === 'entity.parse.failed') {
      res.status(400).json({
        error: {
          code: 'INVALID_JSON',
          message: 'Dữ liệu JSON không hợp lệ.',
          requestId: req.requestId,
        },
      });
      return;
    }
    if (error?.type === 'entity.too.large') {
      res.status(413).json({
        error: {
          code: 'PAYLOAD_TOO_LARGE',
          message: 'Dữ liệu vượt giới hạn.',
          requestId: req.requestId,
        },
      });
      return;
    }
    const known = error instanceof AppError;
    if (!known)
      console.error(
        'Request failed',
        req.requestId,
        error instanceof Error ? error.name : 'UnknownError',
      );
    res.status(known ? error.status : 500).json({
      error: {
        code: known ? error.code : 'INTERNAL_ERROR',
        message: known ? error.message : 'Có lỗi hệ thống. Vui lòng thử lại.',
        requestId: req.requestId,
      },
    });
  };
  app.use(errors);
  return app;
}
