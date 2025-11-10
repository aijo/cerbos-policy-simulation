/**
 * Main Application Entry Point
 * Sample Express application with Cerbos authorization
 */

import express, { Request, Response } from 'express';
import { config } from 'dotenv';
import { appConfig } from '../config/app.config';
import { cerbosClient } from './services/cerbos.client';
import { setupAuthorizationRoutes } from './controllers/authz.controller';
import { requirePermission } from './middleware/authz.middleware';
import { createPrincipal } from './models/principal.model';
import { CustomerResourceBuilder } from './models/resource.model';

// Load environment variables
config();

const app = express();

// Middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Request logging middleware
app.use((req, res, next) => {
  console.log(`${new Date().toISOString()} - ${req.method} ${req.path}`);
  next();
});

/**
 * Mock authentication middleware
 * In production, replace this with your actual authentication system
 */
app.use((req: any, res, next) => {
  // Mock user object - in production, this would come from JWT/session
  req.user = {
    id: 'user:U02',
    userId: 'user:U02',
    roles: ['RM'],
    bu: 'SME',
    division: 'Business Banking L1',
    teamGroup: 'TG1',
    team: 'Northest 1',
    subTeam: 'TL 1',
    coverageArea: 'Area 1',
    managerId: 'user:U06',
    title: 'Relationship Manager',
  };
  next();
});

// Health check
app.get('/health', (req: Request, res: Response) => {
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    service: 'cerbos-authorization-service',
  });
});

// Authorization API routes
const authzRouter = express.Router();
setupAuthorizationRoutes(authzRouter);
app.use('/api/authz', authzRouter);

// In-memory mock customers
const mockCustomers = [
  new CustomerResourceBuilder('customer:001')
    .withOwner({
      id: 'user:U02',
      role: 'RM',
      bu: 'SME',
      division: 'Business Banking L1',
      team_group: 'TG1',
      team: 'Northest 1',
      sub_team: 'TL 1',
      coverage_area: 'Area 1',
      manager_id: 'user:U06',
    })
    .withOcCode('2001')
    .build(),
  new CustomerResourceBuilder('customer:002')
    .withOwner({
      id: 'user:U03',
      role: 'RM',
      bu: 'SME',
      division: 'Business Banking L1',
      team_group: 'TG2',
      team: 'Northest 1',
      sub_team: 'TL 1',
      coverage_area: 'Area 2',
      manager_id: 'user:U06',
    })
    .withOcCode('3965')
    .build(),
  new CustomerResourceBuilder('customer:003')
    .withOwner({
      id: 'user:U04',
      role: 'RM',
      bu: 'SME',
      division: 'Business Banking L1',
      team_group: 'TG1',
      team: 'Northest 1',
      sub_team: 'ARM 1',
      coverage_area: 'Area 1',
      manager_id: 'user:U06',
    })
    .withOcCode('2100')
    .build(),
];

function loadCustomer(id: string) {
  const resourceId = id.startsWith('customer:') ? id : `customer:${id}`;
  const customer = mockCustomers.find((c) => c.id === resourceId);
  if (!customer) {
    throw new Error('Customer not found');
  }
  return customer;
}

/**
 * Example: Get customer (protected)
 */
app.get(
  '/api/customers/:id',
  requirePermission('customer', 'read', {
    resourceLoader: async (req) => loadCustomer(req.params.id),
  }),
  (req: Request, res: Response) => {
    res.json({
      customer: req.authorizedResource,
    });
  }
);

/**
 * Example: List customers with optional filtering through Cerbos
 */
app.get('/api/customers', async (req: Request, res: Response) => {
  res.json({
    customers: mockCustomers,
  });
});

// 404 handler
app.use((req: Request, res: Response) => {
  res.status(404).json({
    error: 'Not Found',
    message: `Route ${req.method} ${req.path} not found`,
  });
});

// Error handler
app.use((err: any, req: Request, res: Response, next: any) => {
  console.error('Error:', err);
  res.status(err.status || 500).json({
    error: err.name || 'Internal Server Error',
    message: err.message || 'An unexpected error occurred',
  });
});

/**
 * Start server
 */
async function startServer() {
  try {
    // Connect to Cerbos
    console.log('🔌 Connecting to Cerbos...');
    await cerbosClient.connect();

    // Start Express server
    const port = appConfig.app.port;
    app.listen(port, () => {
      console.log(`✅ Server started successfully`);
      console.log(`📡 Listening on port ${port}`);
      console.log(`🔐 Cerbos authorization enabled`);
      console.log(`\n📚 Available endpoints:`);
      console.log(`   GET    /health`);
      console.log(`   POST   /api/authz/check`);
      console.log(`   POST   /api/authz/check-multiple`);
      console.log(`   POST   /api/authz/check-batch`);
      console.log(`   GET    /api/customers`);
      console.log(`   GET    /api/customers/:id`);
      console.log(`\n🚀 Environment: ${appConfig.app.env}`);
    });
  } catch (error) {
    console.error('❌ Failed to start server:', error);
    process.exit(1);
  }
}

// Graceful shutdown
process.on('SIGTERM', async () => {
  console.log('SIGTERM received, shutting down gracefully...');
  await cerbosClient.disconnect();
  process.exit(0);
});

process.on('SIGINT', async () => {
  console.log('SIGINT received, shutting down gracefully...');
  await cerbosClient.disconnect();
  process.exit(0);
});

// Start the server
startServer();

export default app;
