/**
 * Authorization Middleware - Express middleware for protecting routes
 */

import { Request, Response, NextFunction } from 'express';
import { authorizationService } from '../services/authz.service';
import { Principal } from '../models/principal.model';
import { Resource, ResourceKind } from '../models/resource.model';

/**
 * Extend Express Request to include principal and authorization info
 */
declare global {
  namespace Express {
    interface Request {
      principal?: Principal;
      authorizedResource?: Resource;
    }
  }
}

export interface RequirePermissionOptions {
  /**
   * Optional function to load the resource from the request
   * If not provided, a basic resource will be created from route params
   */
  resourceLoader?: (req: Request) => Promise<Resource> | Resource;

  /**
   * Function to extract principal from request
   * Default assumes req.user exists with required fields
   */
  principalExtractor?: (req: Request) => Promise<Principal> | Principal;

  /**
   * Custom error handler
   */
  onDenied?: (req: Request, res: Response, reason: string) => void;

  /**
   * Custom handler when resource is not found
   */
  onResourceNotFound?: (req: Request, res: Response) => void;
}

/**
 * Default principal extractor - assumes authentication middleware sets req.user
 */
function defaultPrincipalExtractor(req: Request): Principal {
  const user = (req as any).user;

  if (!user) {
    throw new Error('User not authenticated. Ensure authentication middleware runs first.');
  }

  return {
    id: user.id || user.userId || user.sub,
    roles: user.roles || ['RM'],
    attr: {
      bu: user.bu || '',
      division: user.division,
      team_group: user.teamGroup,
      team: user.team,
      sub_team: user.subTeam,
      coverage_area: user.coverageArea,
      oc_code: user.ocCode,
      manager_id: user.managerId,
      title: user.title,
      location: user.location,
      ip_address: req.ip,
      ...user.customAttributes,
    },
  };
}

/**
 * Default resource loader - creates basic resource from route params
 */
function defaultResourceLoader(resourceKind: ResourceKind): (req: Request) => Resource {
  return (req: Request) => {
    const resourceId = req.params.id || req.params.resourceId;

    if (!resourceId) {
      throw new Error('Resource ID not found in route params');
    }

    return {
      id: `${resourceKind}:${resourceId}`,
      kind: resourceKind,
      attr: {
        // Will need to be loaded from database in real scenarios
        // This is a placeholder
      },
    };
  };
}

/**
 * Default denial handler
 */
function defaultDenialHandler(_req: Request, res: Response, reason: string): void {
  res.status(403).json({
    error: 'Forbidden',
    message: 'You do not have permission to perform this action',
    reason,
  });
}

/**
 * Default resource not found handler
 */
function defaultResourceNotFoundHandler(_req: Request, res: Response): void {
  res.status(404).json({
    error: 'Not Found',
    message: 'Resource not found',
  });
}

/**
 * Middleware factory to require specific permission
 *
 * @example
 * // Basic usage
 * app.get('/customers/:id',
 *   requirePermission('customer', 'read'),
 *   customerController.getCustomer
 * );
 *
 * // With custom resource loader
 * app.get('/customers/:id',
 *   requirePermission('customer', 'read', {
 *     resourceLoader: async (req) => {
 *       const customer = await Customer.findById(req.params.id);
 *       return {
 *         id: `customer:${customer.id}`,
 *         kind: 'customer',
 *         attr: {
 *           oc_code: customer.ocCode,
 *           owner: customer.ownerMeta,
 *         },
 *       };
 *     }
 *   }),
 *   customerController.getCustomer
 * );
 */
export function requirePermission(
  resourceKind: ResourceKind,
  action: string,
  options: RequirePermissionOptions = {}
): (req: Request, res: Response, next: NextFunction) => Promise<void> {
  const {
    resourceLoader = defaultResourceLoader(resourceKind),
    principalExtractor = defaultPrincipalExtractor,
    onDenied = defaultDenialHandler,
    onResourceNotFound = defaultResourceNotFoundHandler,
  } = options;

  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      // Extract principal from request
      const principal = await principalExtractor(req);
      req.principal = principal;

      // Load resource
      let resource: Resource;
      try {
        resource = await resourceLoader(req);
      } catch (error: any) {
        if (error?.message && (error.message.includes('not found') || error.message.includes('Not found'))) {
          onResourceNotFound(req, res);
          return;
        }
        throw error;
      }

      req.authorizedResource = resource;

      // Check permission
      const result = await authorizationService.checkPermission(
        principal,
        resource,
        action
      );

      if (!result.allowed) {
        onDenied(
          req,
          res,
          `Permission denied for action '${action}' on ${resourceKind}:${resource.id}`
        );
        return;
      }

      // Permission granted, continue to next middleware
      next();
    } catch (error: any) {
      console.error('Authorization middleware error:', error);
      res.status(500).json({
        error: 'Internal Server Error',
        message: error?.message ?? 'Authorization check failed',
      });
    }
  };
}

/**
 * Middleware to require any of the specified permissions
 * Grants access if the principal has at least one of the actions
 */
export function requireAnyPermission(
  resourceKind: ResourceKind,
  actions: string[],
  options: RequirePermissionOptions = {}
): (req: Request, res: Response, next: NextFunction) => Promise<void> {
  const {
    resourceLoader = defaultResourceLoader(resourceKind),
    principalExtractor = defaultPrincipalExtractor,
    onDenied = defaultDenialHandler,
    onResourceNotFound = defaultResourceNotFoundHandler,
  } = options;

  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const principal = await principalExtractor(req);
      req.principal = principal;

      let resource: Resource;
      try {
        resource = await resourceLoader(req);
      } catch (error: any) {
        if (error?.message && error.message.includes('not found')) {
          onResourceNotFound(req, res);
          return;
        }
        throw error;
      }

      req.authorizedResource = resource;

      // Check all permissions
      const permissions = await authorizationService.checkPermissions(
        principal,
        resource,
        actions
      );

      // Check if any action is allowed
      const hasAnyPermission = Object.values(permissions).some((allowed) => allowed);

      if (!hasAnyPermission) {
        onDenied(
          req,
          res,
          `Permission denied. None of the actions [${actions.join(', ')}] are allowed on ${resourceKind}:${resource.id}`
        );
        return;
      }

      next();
    } catch (error: any) {
      console.error('Authorization middleware error:', error);
      res.status(500).json({
        error: 'Internal Server Error',
        message: error?.message ?? 'Authorization check failed',
      });
    }
  };
}

/**
 * Middleware to require all of the specified permissions
 * Grants access only if the principal has all of the actions
 */
export function requireAllPermissions(
  resourceKind: ResourceKind,
  actions: string[],
  options: RequirePermissionOptions = {}
): (req: Request, res: Response, next: NextFunction) => Promise<void> {
  const {
    resourceLoader = defaultResourceLoader(resourceKind),
    principalExtractor = defaultPrincipalExtractor,
    onDenied = defaultDenialHandler,
    onResourceNotFound = defaultResourceNotFoundHandler,
  } = options;

  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const principal = await principalExtractor(req);
      req.principal = principal;

      let resource: Resource;
      try {
        resource = await resourceLoader(req);
      } catch (error: any) {
        if (error?.message && error.message.includes('not found')) {
          onResourceNotFound(req, res);
          return;
        }
        throw error;
      }

      req.authorizedResource = resource;

      // Check all permissions
      const permissions = await authorizationService.checkPermissions(
        principal,
        resource,
        actions
      );

      // Check if all actions are allowed
      const hasAllPermissions = Object.values(permissions).every((allowed) => allowed);

      if (!hasAllPermissions) {
        const deniedActions = Object.entries(permissions)
          .filter(([_, allowed]) => !allowed)
          .map(([action, _]) => action);

        onDenied(
          req,
          res,
          `Permission denied. Missing permissions for actions: [${deniedActions.join(', ')}] on ${resourceKind}:${resource.id}`
        );
        return;
      }

      next();
    } catch (error: any) {
      console.error('Authorization middleware error:', error);
      res.status(500).json({
        error: 'Internal Server Error',
        message: error?.message ?? 'Authorization check failed',
      });
    }
  };
}
