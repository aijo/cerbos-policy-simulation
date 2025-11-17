/**
 * Authentication Middleware
 * Extracts user information from request headers and attaches to req.user
 */

import { Request, Response, NextFunction } from 'express';
import { UserRole } from '../models/principal.model';

export interface AuthenticatedUser {
  id: string;
  userId: string;
  roles: UserRole[];
  bu: string;
  division?: string;
  teamGroup?: string;
  team?: string;
  subTeam?: string;
  coverageArea?: string;
  managerId?: string;
  title?: string;
  ocCode?: string;
  location?: string;
}

/**
 * Authentication middleware that extracts user info from headers
 * In production, replace this with JWT validation or session management
 */
export function authenticateUser(req: Request, res: Response, next: NextFunction): void {
  try {
    // Extract user information from headers
    const userId = req.headers['x-user-id'] as string;
    const roles = req.headers['x-user-roles'] as string;
    const bu = req.headers['x-user-bu'] as string;
    const division = req.headers['x-user-division'] as string;
    const teamGroup = req.headers['x-user-team-group'] as string;
    const team = req.headers['x-user-team'] as string;
    const subTeam = req.headers['x-user-sub-team'] as string;
    const coverageArea = req.headers['x-user-coverage-area'] as string;
    const managerId = req.headers['x-user-manager-id'] as string;
    const title = req.headers['x-user-title'] as string;
    const ocCode = req.headers['x-user-oc-code'] as string;
    const location = req.headers['x-user-location'] as string;

    // Validate required fields
    if (!userId) {
      res.status(401).json({
        error: 'Unauthorized',
        message: 'Missing X-User-Id header',
      });
      return;
    }

    if (!roles) {
      res.status(401).json({
        error: 'Unauthorized',
        message: 'Missing X-User-Roles header',
      });
      return;
    }

    if (!bu) {
      res.status(401).json({
        error: 'Unauthorized',
        message: 'Missing X-User-Bu header (business unit is required)',
      });
      return;
    }

    // Parse roles (comma-separated)
    const roleArray = roles.split(',').map((r) => r.trim()) as UserRole[];

    // Validate roles
    const validRoles: UserRole[] = [
      'CEO',
      'SME Management',
      'Division',
      'BD',
      'ARM',
      'TL',
      'RM Coverage',
      'RM',
      'SME Support',
      'SME Admin',
      'System',
    ];

    const invalidRoles = roleArray.filter((role) => !validRoles.includes(role));
    if (invalidRoles.length > 0) {
      res.status(401).json({
        error: 'Unauthorized',
        message: `Invalid roles: ${invalidRoles.join(', ')}`,
      });
      return;
    }

    // Attach user to request
    (req as any).user = {
      id: userId.startsWith('user:') ? userId : `user:${userId}`,
      userId: userId.startsWith('user:') ? userId : `user:${userId}`,
      roles: roleArray,
      bu,
      division,
      teamGroup,
      team,
      subTeam,
      coverageArea,
      managerId,
      title,
      ocCode,
      location,
    } as AuthenticatedUser;

    next();
  } catch (error) {
    console.error('Authentication error:', error);
    res.status(500).json({
      error: 'Internal Server Error',
      message: 'Failed to authenticate user',
    });
  }
}

/**
 * Optional authentication middleware - doesn't fail if no user is present
 * Useful for endpoints that work with or without authentication
 */
export function optionalAuthenticateUser(req: Request, res: Response, next: NextFunction): void {
  try {
    const userId = req.headers['x-user-id'] as string;

    // If no user ID, just continue without authentication
    if (!userId) {
      next();
      return;
    }

    // If user ID is present, perform full authentication
    authenticateUser(req, res, next);
  } catch (_error) {
    // On error, just continue without authentication
    next();
  }
}

