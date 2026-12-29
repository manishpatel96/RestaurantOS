import express from 'express';
import compression from 'compression';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import { env } from './config/env.js';
import { errorHandler } from './middleware/errorHandler.js';
import { UPLOADS_ROOT } from './utils/fileStorage.js';

import authRoutes from './modules/auth/auth.routes.js';
import superAdminRoutes from './modules/super-admin/superAdmin.routes.js';
import restaurantRoutes from './modules/restaurant/restaurant.routes.js';
import tablesRoutes from './modules/tables/tables.routes.js';
import menuRoutes from './modules/menu/menu.routes.js';
import ordersRoutes from './modules/orders/orders.routes.js';
import kitchenRoutes from './modules/kitchen/kitchen.routes.js';
import billingRoutes from './modules/billing/billing.routes.js';
import inventoryRoutes from './modules/inventory/inventory.routes.js';
import customersRoutes from './modules/customers/customers.routes.js';
import reportsRoutes from './modules/reports/reports.routes.js';
import publicQrRoutes from './modules/public-qr/publicQr.routes.js';

export function createApp() {
  const app = express();

  app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
  app.use(
    cors({
      origin: [env.frontendUrl, 'http://localhost:5173', 'http://127.0.0.1:5173'],
      credentials: true,
    })
  );
  app.use(compression());
  app.use(express.json({ limit: '5mb' }));
  app.use(cookieParser());
  app.use('/uploads', express.static(UPLOADS_ROOT, { maxAge: '7d' }));

  app.get('/api/health', (_req, res) => {
    res.json({ success: true, status: 'OK', service: 'RestaurantOS API', timestamp: new Date().toISOString() });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/super-admin', superAdminRoutes);
  app.use('/api/platform', superAdminRoutes);
  app.use('/api/restaurant', restaurantRoutes);
  app.use('/api/tables', tablesRoutes);
  app.use('/api/menu', menuRoutes);
  app.use('/api/orders', ordersRoutes);
  app.use('/api/kitchen', kitchenRoutes);
  app.use('/api/billing', billingRoutes);
  app.use('/api/inventory', inventoryRoutes);
  app.use('/api/customers', customersRoutes);
  app.use('/api/reports', reportsRoutes);
  app.use('/api/public/qr', publicQrRoutes);

  app.use(errorHandler);
  return app;
}
