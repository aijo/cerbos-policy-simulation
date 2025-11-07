/**
 * Authorization Service - High-level authorization operations
 */

import { CheckResourcesResult } from '@cerbos/core';
import { ensureCerbosConnection } from './cerbos.client';
import { Principal } from '../models/principal.model';
import { Resource } from '../models/resource.model';

export interface PermissionCheckResult {
  allowed: boolean;
  effectiveDerivedRoles?: string[];
  validationErrors?: string[];
}

export interface BatchCheckResult {
  [resourceId: string]: PermissionCheckResult;
}

/**
 * Authorization Service
 */
export class AuthorizationService {
  /**
   * Check if a principal can perform a single action on a resource
   */
  async checkPermission(
    principal: Principal,
    resource: Resource,
    action: string
  ): Promise<PermissionCheckResult> {
    try {
      const client = await ensureCerbosConnection();

      const result = await client.checkResource({
        principal,
        resource,
        actions: [action],
      });

      return {
        allowed: result.isAllowed(action),
        effectiveDerivedRoles: result.effectiveDerivedRoles,
        validationErrors: result.validationErrors,
      };
    } catch (error) {
      console.error('Permission check failed:', error);
      throw new Error(`Failed to check permission: ${error.message}`);
    }
  }

  /**
   * Check multiple actions on a single resource
   */
  async checkPermissions(
    principal: Principal,
    resource: Resource,
    actions: string[]
  ): Promise<Record<string, boolean>> {
    try {
      const client = await ensureCerbosConnection();

      const result = await client.checkResource({
        principal,
        resource,
        actions,
      });

      const permissions: Record<string, boolean> = {};
      for (const action of actions) {
        permissions[action] = result.isAllowed(action);
      }

      return permissions;
    } catch (error) {
      console.error('Multiple permissions check failed:', error);
      throw new Error(`Failed to check permissions: ${error.message}`);
    }
  }

  /**
   * Check permission across multiple resources (batch operation)
   */
  async checkBatch(
    principal: Principal,
    resources: Resource[],
    action: string
  ): Promise<BatchCheckResult> {
    try {
      const client = await ensureCerbosConnection();

      const resourceRequests = resources.map((resource) => ({
        resource,
        actions: [action],
      }));

      const results = await client.checkResources({
        principal,
        resources: resourceRequests,
      });

      const batchResult: BatchCheckResult = {};

      for (const result of results.results) {
        batchResult[result.resource.id] = {
          allowed: result.isAllowed(action),
          effectiveDerivedRoles: result.effectiveDerivedRoles,
          validationErrors: result.validationErrors,
        };
      }

      return batchResult;
    } catch (error) {
      console.error('Batch permission check failed:', error);
      throw new Error(`Failed to check batch permissions: ${error.message}`);
    }
  }

  /**
   * Get all allowed actions for a principal on a resource
   */
  async getAllowedActions(
    principal: Principal,
    resource: Resource,
    allActions: string[]
  ): Promise<string[]> {
    try {
      const permissions = await this.checkPermissions(principal, resource, allActions);

      return Object.entries(permissions)
        .filter(([_, allowed]) => allowed)
        .map(([action, _]) => action);
    } catch (error) {
      console.error('Get allowed actions failed:', error);
      throw new Error(`Failed to get allowed actions: ${error.message}`);
    }
  }

  /**
   * Filter resources based on permission
   * Returns only resources that the principal has permission to perform the action on
   */
  async filterResources(
    principal: Principal,
    resources: Resource[],
    action: string
  ): Promise<Resource[]> {
    try {
      const batchResult = await this.checkBatch(principal, resources, action);

      return resources.filter((resource) => batchResult[resource.id]?.allowed);
    } catch (error) {
      console.error('Filter resources failed:', error);
      throw new Error(`Failed to filter resources: ${error.message}`);
    }
  }

  /**
   * Check if principal is allowed to perform action on resource
   * Simplified wrapper that returns only boolean
   */
  async isAllowed(
    principal: Principal,
    resource: Resource,
    action: string
  ): Promise<boolean> {
    const result = await this.checkPermission(principal, resource, action);
    return result.allowed;
  }

  /**
   * Plan resources - check what actions are available without actually checking permission
   * Useful for UI to show/hide buttons based on potential permissions
   */
  async planResources(
    principal: Principal,
    resourceKind: string,
    action: string,
    attributes?: Record<string, any>
  ): Promise<any> {
    try {
      const client = await ensureCerbosConnection();

      // Note: planResources is available in newer versions of Cerbos
      if ('planResources' in client) {
        return await (client as any).planResources({
          principal,
          resource: {
            kind: resourceKind,
            attr: attributes || {},
          },
          action,
        });
      } else {
        throw new Error('planResources is not supported by this Cerbos client version');
      }
    } catch (error) {
      console.error('Plan resources failed:', error);
      throw new Error(`Failed to plan resources: ${error.message}`);
    }
  }

  /**
   * Validate that a principal and resource match their schemas
   */
  async validate(principal: Principal, resource: Resource): Promise<boolean> {
    try {
      const client = await ensureCerbosConnection();

      const result = await client.checkResource({
        principal,
        resource,
        actions: ['read'], // Use a dummy action for validation
      });

      // If there are validation errors, the schemas don't match
      return !result.validationErrors || result.validationErrors.length === 0;
    } catch (error) {
      console.error('Validation failed:', error);
      return false;
    }
  }
}

// Export singleton instance
export const authorizationService = new AuthorizationService();
