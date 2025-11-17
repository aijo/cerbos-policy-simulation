import * as React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import PoliciesListPage from './pages/PoliciesListPage';
import PolicyDetailPage from './pages/PolicyDetailPage';
import PolicyWizardPage from './pages/PolicyWizardPage';

import { Button } from './components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from './components/ui/card';
import { Input } from './components/ui/input';
import { Label } from './components/ui/label';
import { Textarea } from './components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './components/ui/select';
import { Switch } from './components/ui/switch';
import { Checkbox } from './components/ui/checkbox';
import { Badge } from './components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from './components/ui/table';
import { PolicyDefinitionBuilder } from './components/policy-definition-builder';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from './components/ui/dialog';
import { useToast } from './components/ui/use-toast';
import { cn } from './lib/utils';

export type PolicyKind = 'resource' | 'principal' | 'derived_roles' | 'schema';
export type PolicyStatus = 'draft' | 'active' | 'disabled' | 'archived';

interface PolicySummary {
  id: string;
  kind: PolicyKind;
  name: string;
  description?: string;
  latestVersion?: string;
  latestStatus?: PolicyStatus;
}

interface PolicyVersion {
  id: string;
  version: string;
  scope?: string;
  status: PolicyStatus;
  definition: any;
  createdAt: string;
}

interface PolicyDetail {
  id: string;
  kind: PolicyKind;
  name: string;
  description?: string;
  versions: PolicyVersion[];
}

const STATUS_VARIANT: Record<string, any> = {
  draft: 'warning',
  active: 'success',
  disabled: 'secondary',
  archived: 'destructive',
};

const kindOptions: { value: PolicyKind | 'all'; label: string }[] = [
  { value: 'all', label: 'All kinds' },
  { value: 'resource', label: 'Resource' },
  { value: 'principal', label: 'Principal' },
  { value: 'derived_roles', label: 'Derived roles' },
  { value: 'schema', label: 'Schema' },
];

const WIZARD_STEPS = ['Kind', 'Metadata', 'Definition', 'Review'] as const;


const App: React.FC = () => {
  return (
    <div className="min-h-screen bg-background">
      <header className="border-b bg-card">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
          <div>
            <h1 className="text-lg font-semibold">Cerbos Policy Admin</h1>
            <p className="text-xs text-muted-foreground">
              Manage resource, principal, derived role and schema policies.
            </p>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-4">
        <Routes>
          <Route path="/" element={<Navigate to="/policies" replace />} />
          <Route path="/policies" element={<PoliciesListPage />} />
          <Route path="/policies/new" element={<PolicyWizardPage mode="create" />} />
          <Route path="/policies/:id" element={<PolicyDetailPage />} />
          <Route
            path="/policies/:id/new-version"
            element={<PolicyWizardPage mode="newVersion" />}
          />
          <Route path="*" element={<Navigate to="/policies" replace />} />
        </Routes>
      </main>
    </div>
  );

  // Legacy implementation (kept for reference, not executed)
  const { push } = useToast();
  const [policies, setPolicies] = React.useState<PolicySummary[]>([]);
  const [loading, setLoading] = React.useState(false);
  const [selectedKind, setSelectedKind] = React.useState<PolicyKind | 'all'>('all');
  const [selected, setSelected] = React.useState<PolicyDetail | null>(null);
  const [detailOpen, setDetailOpen] = React.useState(false);
  const [showOnlyActive, setShowOnlyActive] = React.useState(false);
  const [isSaving, setIsSaving] = React.useState(false);
  const [statusFilter, setStatusFilter] = React.useState<Record<PolicyStatus, boolean>>({
    draft: true,
    active: true,
    disabled: true,
    archived: false,
  });

  const [wizardOpen, setWizardOpen] = React.useState(false);
  const [wizardMode, setWizardMode] = React.useState<'create' | 'newVersion'>('create');
  const [wizardStep, setWizardStep] = React.useState(1);
  const [wizardKind, setWizardKind] = React.useState<PolicyKind>('resource');
  const [wizardPolicyId, setWizardPolicyId] = React.useState<string | null>(null);
  const [wizardName, setWizardName] = React.useState('');
  const [wizardDescription, setWizardDescription] = React.useState('');
  const [wizardVersion, setWizardVersion] = React.useState('default');
  const [wizardScope, setWizardScope] = React.useState('');
  const [wizardInitialDefinition, setWizardInitialDefinition] = React.useState<any | null>(null);
  const [wizardError, setWizardError] = React.useState<string | null>(null);
  const [wizardReviewJson, setWizardReviewJson] = React.useState<string>('');
  const wizardFormRef = React.useRef<HTMLFormElement | null>(null);

  const toggleStatusFilter = (status: PolicyStatus) => {
    setStatusFilter((prev) => ({ ...prev, [status]: !prev[status] }));
  };

  const fetchPolicies = React.useCallback(async () => {
    setLoading(true);
    try {
      const url = selectedKind === 'all' ? '/api/policies' : `/api/policies?kind=${selectedKind}`;
      const res = await fetch(url);
      if (!res.ok) throw new Error('Failed to load policies');
      const data: PolicySummary[] = await res.json();
      setPolicies(data);
    } catch (err: any) {
      console.error(err);
      push({
        variant: 'destructive',
        title: 'Failed to load policies',
        description: err.message ?? 'Unexpected error',
      });
    } finally {
      setLoading(false);
    }
  }, [selectedKind, push]);

  const fetchPolicy = React.useCallback(
    async (id: string) => {
      try {
        const res = await fetch(`/api/policies/${id}`);
        if (!res.ok) throw new Error('Failed to load policy detail');
        const data: PolicyDetail = await res.json();
        setSelected(data);
      } catch (err: any) {
        console.error(err);
        push({ variant: 'destructive', title: 'Error', description: err.message });
      }
    },
    [push]
  );

  React.useEffect(() => {
    fetchPolicies();
  }, [fetchPolicies]);

  const filteredPolicies = React.useMemo(() => {
    return policies.filter((p) => {
      if (showOnlyActive) {
        return p.latestStatus === 'active';
      }
      if (!p.latestStatus) {
        return true;
      }
      return statusFilter[p.latestStatus];
    });
  }, [policies, showOnlyActive, statusFilter]);

  const handleActivateVersion = async (policyId: string, versionId: string) => {
    try {
      const res = await fetch(`/api/policies/${policyId}/versions/${versionId}/activate`, {
        method: 'POST',
      });
      if (!res.ok) throw new Error('Activation failed');
      push({ title: 'Version activated', description: 'Policy version was deployed to Cerbos.' });
      await fetchPolicies();
      await fetchPolicy(policyId);
    } catch (err: any) {
      console.error(err);
      push({ variant: 'destructive', title: 'Activation failed', description: err.message });
    }
  };

  const resetWizard = () => {
    setWizardMode('create');
    setWizardStep(1);
    setWizardKind('resource');
    setWizardPolicyId(null);
    setWizardName('');
    setWizardDescription('');
    setWizardVersion('default');
    setWizardScope('');
    setWizardInitialDefinition(null);
    setWizardError(null);
    setWizardReviewJson('');
    if (wizardFormRef.current) {
      wizardFormRef.current.reset();
    }
  };

  const openCreateWizard = () => {
    resetWizard();
    setWizardMode('create');
    setWizardOpen(true);
  };

  const openNewVersionWizard = (policy: PolicyDetail) => {
    resetWizard();
    setWizardMode('newVersion');
    setWizardKind(policy.kind);
    setWizardPolicyId(policy.id);
    setWizardName(policy.name);
    setWizardDescription(policy.description ?? '');
    const latest = policy.versions[0];
    setWizardVersion(latest?.version || 'default');
    setWizardScope(latest?.scope || '');
    setWizardInitialDefinition(latest?.definition ?? null);
    setWizardOpen(true);
  };

  const handleWizardNext = () => {
    setWizardError(null);
    if (wizardStep === 1) {
      setWizardStep(2);
      return;
    }
    if (wizardStep === 2) {
      if (!wizardName.trim()) {
        setWizardError('Name is required.');
        return;
      }
      if (!wizardVersion.trim()) {
        setWizardError('Version is required.');
        return;
      }
      setWizardStep(3);
      return;
    }
    if (wizardStep === 3) {
      if (!wizardFormRef.current) return;
      try {
        const fd = new FormData(wizardFormRef.current);
        const defText = (fd.get('definition') as string) || '';
        if (!defText.trim()) {
          throw new Error('Definition is empty.');
        }
        JSON.parse(defText);
        setWizardReviewJson(defText);
        setWizardStep(4);
      } catch (err: any) {
        setWizardError(`Invalid JSON definition: ${err.message}`);
      }
    }
  };

  const handleWizardPrev = () => {
    setWizardError(null);
    setWizardStep((step) => Math.max(1, step - 1));
  };

  const handleWizardSubmit: React.FormEventHandler<HTMLFormElement> = async (e) => {
    e.preventDefault();
    if (!wizardFormRef.current) return;
    const fd = new FormData(wizardFormRef.current);

    const body: any = {
      kind: wizardKind,
      version: wizardVersion,
      scope: wizardScope || undefined,
    };

    if (wizardMode === 'create') {
      body.name = wizardName;
      body.description = wizardDescription || undefined;
    }

    try {
      const defText = (fd.get('definition') as string) || '';
      body.definition = JSON.parse(defText);
    } catch (err: any) {
      setWizardError(`Invalid JSON definition: ${err.message}`);
      return;
    }

    setIsSaving(true);
    try {
      const res = await fetch(
        wizardMode === 'create' ? '/api/policies' : `/api/policies/${wizardPolicyId}/versions`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        }
      );
      const data = await res.json().catch(() => undefined);
      if (!res.ok) {
        throw new Error(data?.message || 'Failed to save policy');
      }
      push({
        title: wizardMode === 'create' ? 'Policy saved' : 'Version saved',
        description:
          wizardMode === 'create'
            ? `${body.name} (${body.kind}) created.`
            : `Version ${body.version} for ${wizardName} created.`,
      });
      await fetchPolicies();
      if (wizardMode === 'newVersion' && wizardPolicyId) {
        await fetchPolicy(wizardPolicyId);
      }
      setWizardOpen(false);
      resetWizard();
    } catch (err: any) {
      console.error(err);
      setWizardError(err.message ?? 'Save failed');
      push({ variant: 'destructive', title: 'Save failed', description: err.message });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b bg-card">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
          <div>
            <h1 className="text-lg font-semibold">Cerbos Policy Admin</h1>
            <p className="text-xs text-muted-foreground">Manage resource, principal, derived role and schema policies.</p>
          </div>
          <div className="flex flex-col items-end gap-2">
            <Label htmlFor="show-active" className="flex items-center gap-2 text-xs">
              <Switch
                id="show-active"
                checked={showOnlyActive}
                onCheckedChange={(v) => setShowOnlyActive(!!v)}
              />
              Show only active
            </Label>
            <div className="flex flex-wrap justify-end gap-2 text-[11px]">
              {(['draft', 'active', 'disabled', 'archived'] as PolicyStatus[]).map((status) => (
                <div key={status} className="flex items-center gap-1">
                  <Checkbox
                    id={`status-${status}`}
                    checked={statusFilter[status]}
                    onCheckedChange={() => toggleStatusFilter(status)}
                  />
                  <Label htmlFor={`status-${status}`} className="capitalize">
                    {status}
                  </Label>
                </div>
              ))}
            </div>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-4 px-4 py-4">
        <Card className="flex flex-col overflow-hidden">
          <CardHeader className="flex flex-row items-center justify-between gap-2">
            <div>
              <CardTitle>Policies</CardTitle>
              <CardDescription className="text-xs">
                Browse policies and open details in a focused view.
              </CardDescription>
            </div>
            <div className="flex items-center gap-2">
              <Select
                value={selectedKind}
                onValueChange={(value) => setSelectedKind(value as PolicyKind | 'all')}
              >
                <SelectTrigger className="w-[160px]">
                  <SelectValue placeholder="All kinds" />
                </SelectTrigger>
                <SelectContent>
                  {kindOptions.map((k) => (
                    <SelectItem key={k.value} value={k.value}>
                      {k.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button size="sm" onClick={openCreateWizard}>
                New policy
              </Button>
            </div>
          </CardHeader>
          <CardContent className="flex-1 overflow-auto p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Kind</TableHead>
                  <TableHead>Latest</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  <TableRow>
                    <TableCell colSpan={4} className="py-6 text-center text-xs text-muted-foreground">
                      Loading policies...
                    </TableCell>
                  </TableRow>
                ) : filteredPolicies.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={4} className="py-6 text-center text-xs text-muted-foreground">
                      No policies found.
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredPolicies.map((p) => (
                    <TableRow
                      key={p.id}
                      className={cn(
                        'cursor-pointer',
                        selected?.id === p.id && 'bg-muted'
                      )}
                      onClick={() => {
                        setDetailOpen(true);
                        setSelected(null);
                        fetchPolicy(p.id);
                      }}
                    >
                      <TableCell className="font-medium">{p.name}</TableCell>
                      <TableCell className="capitalize">{p.kind.replace('_', ' ')}</TableCell>
                      <TableCell>{p.latestVersion}</TableCell>
                      <TableCell>
                        {p.latestStatus && (
                          <Badge variant={STATUS_VARIANT[p.latestStatus] || 'secondary'}>
                            {p.latestStatus}
                          </Badge>
                        )}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        <Dialog
          open={detailOpen}
          onOpenChange={(open) => {
            setDetailOpen(open);
            if (!open) {
              setSelected(null);
            }
          }}
        >
          <DialogContent className="max-w-3xl">
            <DialogHeader>
              <DialogTitle>{selected ? selected.name : 'Policy details'}</DialogTitle>
              <DialogDescription className="text-xs">
                {selected ? `${selected.kind} policy` : 'Loading policy details...'}
              </DialogDescription>
            </DialogHeader>
            {selected ? (
              <div className="mt-4 space-y-4">
                {selected.description && (
                  <p className="text-xs text-muted-foreground">{selected.description}</p>
                )}
                <div className="flex items-center justify-between">
                  <div className="text-xs font-semibold">Versions</div>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => openNewVersionWizard(selected)}
                  >
                    New version
                  </Button>
                </div>
                <div className="space-y-1 text-xs">
                  {selected.versions.map((v) => (
                    <div
                      key={v.id}
                      className="flex items-center justify-between rounded-md border px-2 py-1"
                    >
                      <div className="space-y-0.5">
                        <div className="flex items-center gap-2">
                          <span className="font-medium">{v.version}</span>
                          {v.scope && (
                            <span className="text-[11px] text-muted-foreground">({v.scope})</span>
                          )}
                        </div>
                        <div className="text-[11px] text-muted-foreground">
                          {new Date(v.createdAt).toLocaleString()} – {v.status}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge variant={STATUS_VARIANT[v.status] || 'secondary'}>{v.status}</Badge>
                        {v.status !== 'active' && (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => handleActivateVersion(selected.id, v.id)}
                          >
                            Activate
                          </Button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
                {selected.versions[0] && (
                  <div className="space-y-2">
                    <div className="text-xs font-semibold">Latest definition</div>
                    <pre className="max-h-64 overflow-auto rounded-md bg-muted p-2 text-[11px]">
                      {JSON.stringify(selected.versions[0].definition, null, 2)}
                    </pre>
                  </div>
                )}
              </div>
            ) : (
              <p className="mt-4 text-xs text-muted-foreground">Loading policy details...</p>
            )}
          </DialogContent>
        </Dialog>

        <Dialog
          open={wizardOpen}
          onOpenChange={(open) => {
            setWizardOpen(open);
            if (!open) {
              resetWizard();
            }
          }}
        >
          <DialogContent className="max-w-3xl">
            <DialogHeader>
              <DialogTitle>
                {wizardMode === 'create'
                  ? 'New policy'
                  : wizardName
                  ? `New version for ${wizardName}`
                  : 'New policy version'}
              </DialogTitle>
              <DialogDescription className="text-xs">
                Step {wizardStep} of {WIZARD_STEPS.length}: {WIZARD_STEPS[wizardStep - 1]}
              </DialogDescription>
            </DialogHeader>
            <div className="mt-3 space-y-4">
              <div className="flex flex-wrap gap-2 text-[11px]">
                {WIZARD_STEPS.map((label, index) => {
                  const step = index + 1;
                  const isActive = step === wizardStep;
                  const isCompleted = step < wizardStep;
                  return (
                    <div
                      key={label}
                      className={cn(
                        'flex items-center gap-1 rounded-full border px-2 py-1',
                        isActive && 'bg-primary text-primary-foreground border-primary',
                        isCompleted && 'bg-muted'
                      )}
                    >
                      <span className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-primary text-[10px] text-primary-foreground">
                        {step}
                      </span>
                      <span className="text-xs">{label}</span>
                    </div>
                  );
                })}
              </div>
              <form ref={wizardFormRef} onSubmit={handleWizardSubmit} className="space-y-4">
                {wizardStep === 1 && (
                  <div className="space-y-2">
                    <Label className="text-xs">Policy kind</Label>
                    <div className="grid grid-cols-2 gap-2">
                      {(['resource', 'principal', 'derived_roles', 'schema'] as PolicyKind[]).map((kind) => (
                        <button
                          key={kind}
                          type="button"
                          onClick={() => setWizardKind(kind)}
                          className={cn(
                            'flex items-center justify-between rounded-md border px-3 py-2 text-xs capitalize',
                            wizardKind === kind && 'border-primary bg-primary/5'
                          )}
                        >
                          <span>{kind.replace('_', ' ')}</span>
                          {wizardKind === kind && (
                            <span className="text-[10px] text-primary">Selected</span>
                          )}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {wizardStep === 2 && (
                  <div className="space-y-3">
                    {wizardMode === 'create' && (
                      <>
                        <div className="space-y-1">
                          <Label htmlFor="wizard-name">Name</Label>
                          <Input
                            id="wizard-name"
                            value={wizardName}
                            onChange={(e) => setWizardName(e.target.value)}
                            placeholder="e.g. document"
                            required
                          />
                        </div>
                        <div className="space-y-1">
                          <Label htmlFor="wizard-description">Description</Label>
                          <Input
                            id="wizard-description"
                            value={wizardDescription}
                            onChange={(e) => setWizardDescription(e.target.value)}
                            placeholder="Optional description"
                          />
                        </div>
                      </>
                    )}
                    <div className="grid gap-2 md:grid-cols-2">
                      <div className="space-y-1">
                        <Label htmlFor="wizard-version">Version</Label>
                        <Input
                          id="wizard-version"
                          value={wizardVersion}
                          onChange={(e) => setWizardVersion(e.target.value)}
                          required
                        />
                      </div>
                      <div className="space-y-1">
                        <Label htmlFor="wizard-scope">Scope (optional)</Label>
                        <Input
                          id="wizard-scope"
                          value={wizardScope}
                          onChange={(e) => setWizardScope(e.target.value)}
                          placeholder="e.g. dev, prod"
                        />
                      </div>
                    </div>
                  </div>
                )}

                {wizardStep === 3 && (
                  <div className="space-y-2">
                    <PolicyDefinitionBuilder
                      kind={wizardKind}
                      initialDefinition={wizardInitialDefinition ?? undefined}
                    />
                  </div>
                )}

                {wizardStep === 4 && (
                  <div className="space-y-3 text-xs">
                    <div>
                      <div className="font-semibold">Summary</div>
                      <p className="text-muted-foreground">
                        {wizardMode === 'create'
                          ? 'A new policy will be created with the following details.'
                          : 'A new version will be created for the selected policy.'}
                      </p>
                    </div>
                    <div className="grid gap-2 md:grid-cols-2">
                      <div className="space-y-1">
                        <div className="font-medium">Kind</div>
                        <div className="text-muted-foreground capitalize">
                          {wizardKind.replace('_', ' ')}
                        </div>
                      </div>
                      <div className="space-y-1">
                        <div className="font-medium">Version</div>
                        <div className="text-muted-foreground">{wizardVersion}</div>
                      </div>
                      <div className="space-y-1">
                        <div className="font-medium">Scope</div>
                        <div className="text-muted-foreground">
                          {wizardScope || <span className="italic">none</span>}
                        </div>
                      </div>
                      {wizardMode === 'create' && (
                        <div className="space-y-1">
                          <div className="font-medium">Name</div>
                          <div className="text-muted-foreground">{wizardName || '—'}</div>
                        </div>
                      )}
                    </div>
                    <div className="space-y-1">
                      <div className="font-medium">Definition JSON</div>
                      <Textarea
                        readOnly
                        className="h-40 text-[11px] font-mono"
                        value={wizardReviewJson}
                      />
                    </div>
                  </div>
                )}

                {wizardError && (
                  <p className="text-xs text-destructive">{wizardError}</p>
                )}

                <div className="flex items-center justify-between pt-2">
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() => {
                      setWizardOpen(false);
                      resetWizard();
                    }}
                  >
                    Cancel
                  </Button>
                  <div className="flex gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      disabled={wizardStep === 1}
                      onClick={handleWizardPrev}
                    >
                      Back
                    </Button>
                    {wizardStep < 4 ? (
                      <Button type="button" onClick={handleWizardNext}>
                        Next
                      </Button>
                    ) : (
                      <Button type="submit" disabled={isSaving}>
                        {isSaving
                          ? 'Saving…'
                          : wizardMode === 'create'
                          ? 'Submit policy'
                          : 'Submit version'}
                      </Button>
                    )}
                  </div>
                </div>
              </form>
            </div>
          </DialogContent>
        </Dialog>



      </main>
    </div>
  );
};

export default App;

