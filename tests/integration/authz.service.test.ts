/**
 * Integration tests for Authorization Service
 * Note: Requires Cerbos to be running
 */

import { authorizationService } from '../../src/services/authz.service';
import { cerbosClient } from '../../src/services/cerbos.client';
import { createPrincipal } from '../../src/models/principal.model';
import { DocumentResourceBuilder, ProjectResourceBuilder } from '../../src/models/resource.model';

describe('AuthorizationService Integration Tests', () => {
  beforeAll(async () => {
    // Connect to Cerbos before running tests
    await cerbosClient.connect();
  });

  afterAll(async () => {
    // Disconnect after tests
    await cerbosClient.disconnect();
  });

  describe('Document Authorization', () => {
    it('should allow owner to update their own document', async () => {
      const principal = createPrincipal('user:alice', ['employee'], {
        department: 'engineering',
        clearance_level: 'internal',
        employment_type: 'full_time',
      });

      const document = new DocumentResourceBuilder('document:123')
        .withOwner('user:alice')
        .withStatus('draft')
        .withDepartment('engineering')
        .withConfidentiality('internal')
        .build();

      const result = await authorizationService.checkPermission(
        principal,
        document,
        'update'
      );

      expect(result.allowed).toBe(true);
      expect(result.effectiveDerivedRoles).toContain('document_owner');
    });

    it('should deny non-owner from updating document', async () => {
      const principal = createPrincipal('user:bob', ['employee'], {
        department: 'engineering',
        clearance_level: 'internal',
        employment_type: 'full_time',
      });

      const document = new DocumentResourceBuilder('document:123')
        .withOwner('user:alice')
        .withStatus('draft')
        .withDepartment('engineering')
        .withConfidentiality('internal')
        .build();

      const result = await authorizationService.checkPermission(
        principal,
        document,
        'update'
      );

      expect(result.allowed).toBe(false);
    });

    it('should allow employee to read published document in same department', async () => {
      const principal = createPrincipal('user:bob', ['employee'], {
        department: 'engineering',
        clearance_level: 'internal',
        employment_type: 'full_time',
      });

      const document = new DocumentResourceBuilder('document:123')
        .withOwner('user:alice')
        .withStatus('published')
        .withDepartment('engineering')
        .withConfidentiality('public')
        .build();

      const result = await authorizationService.checkPermission(
        principal,
        document,
        'read'
      );

      expect(result.allowed).toBe(true);
    });

    it('should deny employee from reading confidential document without clearance', async () => {
      const principal = createPrincipal('user:bob', ['employee'], {
        department: 'engineering',
        clearance_level: 'internal',
        employment_type: 'full_time',
      });

      const document = new DocumentResourceBuilder('document:123')
        .withOwner('user:alice')
        .withStatus('published')
        .withDepartment('engineering')
        .withConfidentiality('secret')
        .build();

      const result = await authorizationService.checkPermission(
        principal,
        document,
        'read'
      );

      expect(result.allowed).toBe(false);
    });

    it('should allow manager to approve draft document in their department', async () => {
      const principal = createPrincipal('user:carol', ['manager'], {
        department: 'engineering',
        clearance_level: 'confidential',
        employment_type: 'full_time',
        managed_departments: ['engineering'],
      });

      const document = new DocumentResourceBuilder('document:123')
        .withOwner('user:alice')
        .withStatus('draft')
        .withDepartment('engineering')
        .withConfidentiality('internal')
        .build();

      const result = await authorizationService.checkPermission(
        principal,
        document,
        'approve'
      );

      expect(result.allowed).toBe(true);
    });
  });

  describe('Multiple Permissions Check', () => {
    it('should check multiple actions at once', async () => {
      const principal = createPrincipal('user:alice', ['employee'], {
        department: 'engineering',
        clearance_level: 'internal',
        employment_type: 'full_time',
      });

      const document = new DocumentResourceBuilder('document:123')
        .withOwner('user:alice')
        .withStatus('draft')
        .withDepartment('engineering')
        .withConfidentiality('internal')
        .build();

      const permissions = await authorizationService.checkPermissions(
        principal,
        document,
        ['read', 'update', 'delete', 'approve']
      );

      expect(permissions['read']).toBe(true);
      expect(permissions['update']).toBe(true);
      expect(permissions['delete']).toBe(true);
      expect(permissions['approve']).toBe(false); // Employee can't approve
    });
  });

  describe('Batch Permission Check', () => {
    it('should check permissions across multiple resources', async () => {
      const principal = createPrincipal('user:alice', ['employee'], {
        department: 'engineering',
        clearance_level: 'internal',
        employment_type: 'full_time',
      });

      const doc1 = new DocumentResourceBuilder('document:1')
        .withOwner('user:alice')
        .withStatus('draft')
        .withDepartment('engineering')
        .withConfidentiality('internal')
        .build();

      const doc2 = new DocumentResourceBuilder('document:2')
        .withOwner('user:bob')
        .withStatus('published')
        .withDepartment('engineering')
        .withConfidentiality('public')
        .build();

      const doc3 = new DocumentResourceBuilder('document:3')
        .withOwner('user:carol')
        .withStatus('draft')
        .withDepartment('hr')
        .withConfidentiality('internal')
        .build();

      const results = await authorizationService.checkBatch(
        principal,
        [doc1, doc2, doc3],
        'read'
      );

      expect(results['document:1'].allowed).toBe(true);  // Own document
      expect(results['document:2'].allowed).toBe(true);  // Published in same dept
      expect(results['document:3'].allowed).toBe(false); // Different department
    });
  });

  describe('Filter Resources', () => {
    it('should filter resources based on permission', async () => {
      const principal = createPrincipal('user:alice', ['employee'], {
        department: 'engineering',
        clearance_level: 'internal',
        employment_type: 'full_time',
      });

      const doc1 = new DocumentResourceBuilder('document:1')
        .withOwner('user:alice')
        .withStatus('draft')
        .withDepartment('engineering')
        .withConfidentiality('internal')
        .build();

      const doc2 = new DocumentResourceBuilder('document:2')
        .withOwner('user:bob')
        .withStatus('published')
        .withDepartment('engineering')
        .withConfidentiality('public')
        .build();

      const doc3 = new DocumentResourceBuilder('document:3')
        .withOwner('user:carol')
        .withStatus('draft')
        .withDepartment('hr')
        .withConfidentiality('internal')
        .build();

      const allowedResources = await authorizationService.filterResources(
        principal,
        [doc1, doc2, doc3],
        'read'
      );

      expect(allowedResources).toHaveLength(2);
      expect(allowedResources.map(r => r.id)).toContain('document:1');
      expect(allowedResources.map(r => r.id)).toContain('document:2');
      expect(allowedResources.map(r => r.id)).not.toContain('document:3');
    });
  });

  describe('Project Authorization', () => {
    it('should allow project owner full access', async () => {
      const principal = createPrincipal('user:alice', ['employee'], {
        department: 'engineering',
        clearance_level: 'internal',
        employment_type: 'full_time',
      });

      const project = new ProjectResourceBuilder('project:123')
        .withOwner('user:alice')
        .withStatus('active')
        .withDepartment('engineering')
        .withTeamMembers(['user:alice', 'user:bob'])
        .withConfidentiality('internal')
        .build();

      const permissions = await authorizationService.checkPermissions(
        principal,
        project,
        ['read', 'update', 'delete', 'manage_members']
      );

      expect(permissions['read']).toBe(true);
      expect(permissions['update']).toBe(true);
      expect(permissions['delete']).toBe(true);
      expect(permissions['manage_members']).toBe(true);
    });

    it('should allow team member to read and update but not delete', async () => {
      const principal = createPrincipal('user:bob', ['employee'], {
        department: 'engineering',
        clearance_level: 'internal',
        employment_type: 'full_time',
      });

      const project = new ProjectResourceBuilder('project:123')
        .withOwner('user:alice')
        .withStatus('active')
        .withDepartment('engineering')
        .withTeamMembers(['user:alice', 'user:bob'])
        .withConfidentiality('internal')
        .build();

      const permissions = await authorizationService.checkPermissions(
        principal,
        project,
        ['read', 'update', 'delete']
      );

      expect(permissions['read']).toBe(true);
      expect(permissions['update']).toBe(true);
      expect(permissions['delete']).toBe(false);
    });
  });
});
