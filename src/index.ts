/**
 * Main Application Entry Point
 * Sample Express application with Cerbos authorization
 */

import express, { Request, Response } from 'express';
import path from 'path';
import { config } from 'dotenv';
import { appConfig } from '../config/app.config';
import { cerbosClient } from './services/cerbos.client';
import { setupAuthorizationRoutes } from './controllers/authz.controller';
import { setupPolicyRoutes } from './controllers/policy.controller';
import { requirePermission } from './middleware/authz.middleware';
import { authenticateUser } from './middleware/auth.middleware';
import { createPrincipal } from './models/principal.model';
import { CustomerResourceBuilder } from './models/resource.model';
import { authorizationService } from './services/authz.service';

// Load environment variables
config();

const app = express();
const adminDir = path.join(__dirname, '../public/admin');
app.use('/admin', express.static(adminDir));
app.get('/admin', (_req, res) => {
  res.sendFile(path.join(adminDir, 'index.html'));
});

// Middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Request logging middleware
app.use((req, _res, next) => {
  console.log(`${new Date().toISOString()} - ${req.method} ${req.path}`);
  next();
});

// Health check
app.get('/health', (_req: Request, res: Response) => {
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    service: 'cerbos-authorization-service',
  });
});

// Authorization API routes
const authzRouter = express.Router();
setupAuthorizationRoutes(authzRouter);

// Policy management API routes
const policyRouter = express.Router();
setupPolicyRoutes(policyRouter);
app.use('/api/policies', policyRouter);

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
 * Requires authentication via X-User-* headers
 */
app.get(
  '/api/customers/:id',
  authenticateUser,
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
 * List customers with authorization filtering
 * Requires authentication via X-User-* headers
 */
app.get('/api/customers', authenticateUser, async (req: Request, res: Response) => {
  try {
    const user = (req as any).user;

    // Create principal from authenticated user
    const principal = createPrincipal(user.id, user.roles, {
      bu: user.bu,
      division: user.division,
      team_group: user.teamGroup,
      team: user.team,
      sub_team: user.subTeam,
      coverage_area: user.coverageArea,
      manager_id: user.managerId,
      title: user.title,
      oc_code: user.ocCode,
      location: user.location,
      ip_address: req.ip,
    });

    // Filter customers based on 'read' permission
    const authorizedCustomers = await authorizationService.filterResources(
      principal,
      mockCustomers,
      'read'
    );

    res.json({
      customers: authorizedCustomers,
      total: authorizedCustomers.length,
      user: {
        id: user.id,
        roles: user.roles,
      },
    });
  } catch (error: any) {
    console.error('Error filtering customers:', error);
    res.status(500).json({
      error: 'Internal Server Error',
      message: error.message || 'Failed to retrieve customers',
    });
  }
});

// 404 handler
app.use((req: Request, res: Response) => {
  res.status(404).json({
    error: 'Not Found',
    message: `Route ${req.method} ${req.path} not found`,
  });
});

// Error handler
app.use((err: any, _req: Request, res: Response, _next: any) => {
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
