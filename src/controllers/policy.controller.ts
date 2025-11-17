import { Router, Request, Response } from 'express';
import {
  PolicyKind,
  listPolicies,
  getPolicy,
  createPolicyWithVersion,
  createPolicyVersion,
  activatePolicyVersion,
} from '../services/policy.service';

function parseKind(value: any): PolicyKind {
  const allowed: PolicyKind[] = ['resource', 'principal', 'derived_roles', 'schema'];
  if (!allowed.includes(value)) {
    throw new Error(`Invalid policy kind: ${value}`);
  }
  return value;
}

export function setupPolicyRoutes(router: Router): void {
  // List policies with latest version
  router.get('/', async (req: Request, res: Response) => {
    try {
      const kind = req.query.kind as PolicyKind | undefined;
      const items = await listPolicies(kind);
      res.json(items);
    } catch (err: any) {
      console.error('List policies error:', err);
      res.status(500).json({ error: 'Internal Server Error', message: err.message });
    }
  });

  // Get policy with versions
  router.get('/:id', async (req: Request, res: Response) => {
    try {
      const item = await getPolicy(req.params.id);
      if (!item) {
        res.status(404).json({ error: 'Not Found', message: 'Policy not found' });
        return;
      }
      res.json(item);
    } catch (err: any) {
      console.error('Get policy error:', err);
      res.status(500).json({ error: 'Internal Server Error', message: err.message });
    }
  });

  // Create policy and initial version
  router.post('/', async (req: Request, res: Response) => {
    try {
      const { kind, name, description, version, scope, definition } = req.body;
      const createdBy = (req as any).user?.id;
      const result = await createPolicyWithVersion({
        kind: parseKind(kind),
        name,
        description,
        version,
        scope,
        definition,
        createdBy,
      });
      res.status(201).json(result);
    } catch (err: any) {
      console.error('Create policy error:', err);
      res.status(400).json({ error: 'Bad Request', message: err.message });
    }
  });

  // Add new version to existing policy
  router.post('/:id/versions', async (req: Request, res: Response) => {
    try {
      const { kind, version, scope, definition } = req.body;
      const createdBy = (req as any).user?.id;
      const result = await createPolicyVersion({
        policyId: req.params.id,
        kind: parseKind(kind),
        version,
        scope,
        definition,
        createdBy,
      });
      res.status(201).json(result);
    } catch (err: any) {
      console.error('Create policy version error:', err);
      res.status(400).json({ error: 'Bad Request', message: err.message });
    }
  });

  // Activate a policy version (deploy to Cerbos via Admin API)
  router.post('/:id/versions/:versionId/activate', async (req: Request, res: Response) => {
    try {
      await activatePolicyVersion(req.params.versionId);
      res.json({ status: 'ok' });
    } catch (err: any) {
      console.error('Activate policy version error:', err);
      res.status(400).json({ error: 'Bad Request', message: err.message });
    }
  });
}

