/**
 * Authorization Controller - REST API endpoints for authorization checks
 */

import { Request, Response } from 'express';
import { authorizationService } from '../services/authz.service';
import { Principal } from '../models/principal.model';
import { Resource } from '../models/resource.model';

/**
 * Request body interfaces
 */
interface CheckPermissionRequest {
  principal: Principal;
  resource: Resource;
  action: string;
}

interface CheckPermissionsRequest {
  principal: Principal;
  resource: Resource;
  actions: string[];
}

interface CheckBatchRequest {
  principal: Principal;
  resources: Resource[];
  action: string;
}

/**
 * Authorization Controller
 */
export class AuthorizationController {
  /**
   * POST /api/authz/check
   * Check if principal can perform action on resource
   */
  async checkPermission(req: Request, res: Response): Promise<void> {
    try {
      const { principal, resource, action } = req.body as CheckPermissionRequest;

      // Validate input
      if (!principal || !resource || !action) {
        res.status(400).json({
          error: 'Bad Request',
          message: 'Missing required fields: principal, resource, action',
        });
        return;
      }

      const result = await authorizationService.checkPermission(
        principal,
        resource,
        action
      );

      res.json({
        allowed: result.allowed,
        effectiveDerivedRoles: result.effectiveDerivedRoles || [],
        validationErrors: result.validationErrors || [],
      });
    } catch (error: any) {
      console.error('Check permission error:', error);
      res.status(500).json({
        error: 'Internal Server Error',
        message: error?.message ?? 'Unknown error',
      });
    }
  }

  /**
   * POST /api/authz/check-multiple
   * Check multiple actions on a single resource
   */
  async checkPermissions(req: Request, res: Response): Promise<void> {
    try {
      const { principal, resource, actions } = req.body as CheckPermissionsRequest;

      if (!principal || !resource || !actions || !Array.isArray(actions)) {
        res.status(400).json({
          error: 'Bad Request',
          message: 'Missing or invalid fields: principal, resource, actions (array)',
        });
        return;
      }

      const permissions = await authorizationService.checkPermissions(
        principal,
        resource,
        actions
      );

      res.json({
        resourceId: resource.id,
        permissions,
      });
    } catch (error: any) {
      console.error('Check permissions error:', error);
      res.status(500).json({
        error: 'Internal Server Error',
        message: error?.message ?? 'Unknown error',
      });
    }
  }

  /**
   * POST /api/authz/check-batch
   * Check permission across multiple resources
   */
  async checkBatch(req: Request, res: Response): Promise<void> {
    try {
      const { principal, resources, action } = req.body as CheckBatchRequest;

      if (!principal || !resources || !Array.isArray(resources) || !action) {
        res.status(400).json({
          error: 'Bad Request',
          message: 'Missing or invalid fields: principal, resources (array), action',
        });
        return;
      }

      const results = await authorizationService.checkBatch(
        principal,
        resources,
        action
      );

      res.json({
        action,
        results,
      });
    } catch (error: any) {
      console.error('Check batch error:', error);
      res.status(500).json({
        error: 'Internal Server Error',
        message: error?.message ?? 'Unknown error',
      });
    }
  }

  /**
   * POST /api/authz/allowed-actions
   * Get all allowed actions for a principal on a resource
   */
  async getAllowedActions(req: Request, res: Response): Promise<void> {
    try {
      const { principal, resource, actions } = req.body;

      if (!principal || !resource || !actions || !Array.isArray(actions)) {
        res.status(400).json({
          error: 'Bad Request',
          message: 'Missing or invalid fields: principal, resource, actions (array)',
        });
        return;
      }

      const allowedActions = await authorizationService.getAllowedActions(
        principal,
        resource,
        actions
      );

      res.json({
        resourceId: resource.id,
        allowedActions,
      });
    } catch (error: any) {
      console.error('Get allowed actions error:', error);
      res.status(500).json({
        error: 'Internal Server Error',
        message: error?.message ?? 'Unknown error',
      });
    }
  }

  /**
   * POST /api/authz/filter-resources
   * Filter resources based on permission
   */
  async filterResources(req: Request, res: Response): Promise<void> {
    try {
      const { principal, resources, action } = req.body;

      if (!principal || !resources || !Array.isArray(resources) || !action) {
        res.status(400).json({
          error: 'Bad Request',
          message: 'Missing or invalid fields: principal, resources (array), action',
        });
        return;
      }

      const allowedResources = await authorizationService.filterResources(
        principal,
        resources,
        action
      );

      res.json({
        action,
        totalResources: resources.length,
        allowedResources: allowedResources.length,
        resources: allowedResources,
      });
    } catch (error: any) {
      console.error('Filter resources error:', error);
      res.status(500).json({
        error: 'Internal Server Error',
        message: error?.message ?? 'Unknown error',
      });
    }
  }

  /**
   * GET /api/authz/health
   * Health check endpoint
   */
  async healthCheck(_req: Request, res: Response): Promise<void> {
    try {
      res.json({
        status: 'ok',
        service: 'authorization',
        timestamp: new Date().toISOString(),
      });
    } catch (error: any) {
      res.status(500).json({
        status: 'error',
        message: error?.message ?? 'Unknown error',
      });
    }
  }
}

// Export singleton instance
export const authorizationController = new AuthorizationController();

/**
 * Express router setup helper
 */
export function setupAuthorizationRoutes(router: any): void {
  router.post('/check', authorizationController.checkPermission.bind(authorizationController));
  router.post('/check-multiple', authorizationController.checkPermissions.bind(authorizationController));
  router.post('/check-batch', authorizationController.checkBatch.bind(authorizationController));
  router.post('/allowed-actions', authorizationController.getAllowedActions.bind(authorizationController));
  router.post('/filter-resources', authorizationController.filterResources.bind(authorizationController));
  router.get('/health', authorizationController.healthCheck.bind(authorizationController));
}
