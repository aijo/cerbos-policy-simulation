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
import { DocumentResourceBuilder } from './models/resource.model';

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
    id: 'user:demo',
    userId: 'user:demo',
    roles: ['employee'],
    department: 'engineering',
    clearanceLevel: 'internal',
    employmentType: 'full_time',
    title: 'Software Engineer',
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

// Example protected routes

/**
 * Example: Get document (protected)
 */
app.get(
  '/api/documents/:id',
  requirePermission('document', 'read', {
    resourceLoader: async (req) => {
      // In production, load from database
      const docId = req.params.id;

      // Mock document data
      return new DocumentResourceBuilder(`document:${docId}`)
        .withOwner('user:alice')
        .withStatus('published')
        .withDepartment('engineering')
        .withConfidentiality('internal')
        .build();
    },
  }),
  (req: Request, res: Response) => {
    res.json({
      id: req.params.id,
      title: 'Sample Document',
      content: 'This is a protected document',
      owner: 'user:alice',
      status: 'published',
    });
  }
);

/**
 * Example: Update document (protected)
 */
app.put(
  '/api/documents/:id',
  requirePermission('document', 'update', {
    resourceLoader: async (req) => {
      const docId = req.params.id;

      return new DocumentResourceBuilder(`document:${docId}`)
        .withOwner('user:demo') // Current user is owner
        .withStatus('draft')
        .withDepartment('engineering')
        .withConfidentiality('internal')
        .build();
    },
  }),
  (req: Request, res: Response) => {
    res.json({
      message: 'Document updated successfully',
      id: req.params.id,
      updatedBy: (req as any).principal.id,
    });
  }
);

/**
 * Example: Delete document (protected)
 */
app.delete(
  '/api/documents/:id',
  requirePermission('document', 'delete', {
    resourceLoader: async (req) => {
      const docId = req.params.id;

      return new DocumentResourceBuilder(`document:${docId}`)
        .withOwner('user:demo')
        .withStatus('draft')
        .withDepartment('engineering')
        .withConfidentiality('internal')
        .build();
    },
  }),
  (req: Request, res: Response) => {
    res.json({
      message: 'Document deleted successfully',
      id: req.params.id,
    });
  }
);

/**
 * Example: List documents (no authorization, but could filter based on permissions)
 */
app.get('/api/documents', async (req: Request, res: Response) => {
  // In production, you would:
  // 1. Fetch documents from database
  // 2. Use authorizationService.filterResources() to filter based on 'read' permission
  // 3. Return only documents the user can access

  res.json({
    documents: [
      { id: '1', title: 'Document 1', owner: 'user:alice' },
      { id: '2', title: 'Document 2', owner: 'user:bob' },
    ],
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
      console.log(`   GET    /api/documents`);
      console.log(`   GET    /api/documents/:id`);
      console.log(`   PUT    /api/documents/:id`);
      console.log(`   DELETE /api/documents/:id`);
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
