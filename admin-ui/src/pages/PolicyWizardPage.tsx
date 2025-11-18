import * as React from 'react';
import { useNavigate, useParams, Link } from 'react-router-dom';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Textarea } from '../components/ui/textarea';
import { useToast } from '../components/ui/use-toast';
import { cn } from '../lib/utils';
import { PolicyDefinitionBuilder } from '../components/policy-definition-builder';
import { PolicyDetail, PolicyKind, PolicyVersion, STATUS_VARIANT } from '../types/policy';

const WIZARD_STEPS = ['Kind', 'Metadata', 'Definition', 'Review'] as const;

interface PolicyWizardPageProps {
  mode: 'create' | 'newVersion';
}

export const PolicyWizardPage: React.FC<PolicyWizardPageProps> = ({ mode }) => {
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const { push } = useToast();

  const [wizardStep, setWizardStep] = React.useState(1);
  const [wizardKind, setWizardKind] = React.useState<PolicyKind>('resource');
  const [wizardName, setWizardName] = React.useState('');
  const [wizardDescription, setWizardDescription] = React.useState('');
  const [wizardVersion, setWizardVersion] = React.useState('default');
  const [wizardScope, setWizardScope] = React.useState('');
  const [wizardInitialDefinition, setWizardInitialDefinition] = React.useState<any | null>(null);
  const [wizardError, setWizardError] = React.useState<string | null>(null);
  const [wizardReviewJson, setWizardReviewJson] = React.useState('');
  const [isSaving, setIsSaving] = React.useState(false);
  const [basePolicy, setBasePolicy] = React.useState<PolicyDetail | null>(null);

  const wizardFormRef = React.useRef<HTMLFormElement | null>(null);

  const resetWizard = React.useCallback(() => {
    setWizardStep(1);
    setWizardKind('resource');
    setWizardName('');
    setWizardDescription('');
    setWizardVersion('default');
    setWizardScope('');
    setWizardInitialDefinition(null);
    setWizardError(null);
    setWizardReviewJson('');
    if (wizardFormRef.current) wizardFormRef.current.reset();
  }, []);

  React.useEffect(() => {
    resetWizard();
  }, [resetWizard, mode]);

  React.useEffect(() => {
    if (mode !== 'newVersion' || !id) return;
    const load = async () => {
      try {
        const res = await fetch(`/api/policies/${id}`);
        if (!res.ok) throw new Error('Failed to load base policy');
        const data: PolicyDetail = await res.json();
        setBasePolicy(data);
        setWizardKind(data.kind);
        setWizardName(data.name);
        setWizardDescription(data.description ?? '');
        const latest: PolicyVersion | undefined = data.versions[0];
        setWizardVersion(latest?.version || 'default');
        setWizardScope(latest?.scope || '');
        setWizardInitialDefinition(latest?.definition ?? null);
      } catch (err: any) {
        console.error(err);
        push({ variant: 'destructive', title: 'Error', description: err.message });
      }
    };
    load();
  }, [mode, id, push]);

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

  const handleSubmit: React.FormEventHandler<HTMLFormElement> = async (e) => {
    e.preventDefault();
    if (!wizardFormRef.current) return;

    const fd = new FormData(wizardFormRef.current);
    const body: any = {
      kind: wizardKind,
      version: wizardVersion,
      scope: wizardScope || undefined,
    };

    if (mode === 'create') {
      body.name = wizardName;
      body.description = wizardDescription || undefined;
    }

    try {
      // On the final review step, the PolicyDefinitionBuilder (and its hidden
      // `definition` field) is unmounted, so FormData may not contain
      // `definition`. In that case, fall back to the JSON string that we
      // already validated and stored in `wizardReviewJson` when moving from
      // step 3 -> 4.
      const defFromForm = fd.get('definition') as string | null;
      const defText = (defFromForm && defFromForm.trim().length > 0)
        ? defFromForm
        : wizardReviewJson || '';

      if (!defText.trim()) {
        throw new Error('Definition is empty.');
      }

      body.definition = JSON.parse(defText);
    } catch (err: any) {
      setWizardError(`Invalid JSON definition: ${err.message}`);
      return;
    }

    setIsSaving(true);
    try {
      const res = await fetch(
        mode === 'create' ? '/api/policies' : `/api/policies/${id}/versions`,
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
        title: mode === 'create' ? 'Policy saved' : 'Version saved',
        description:
          mode === 'create'
            ? `${body.name} (${body.kind}) created.`
            : `Version ${body.version} for ${wizardName} created.`,
      });
      if (mode === 'create') {
        navigate('/policies');
      } else if (id) {
        navigate(`/policies/${id}`);
      } else {
        navigate('/policies');
      }
    } catch (err: any) {
      console.error(err);
      setWizardError(err.message ?? 'Save failed');
      push({ variant: 'destructive', title: 'Save failed', description: err.message });
    } finally {
      setIsSaving(false);
    }
  };

  const title =
    mode === 'create'
      ? 'New policy'
      : basePolicy
      ? `New version for ${basePolicy.name}`
      : 'New policy version';

  return (
    <div className="space-y-4">
      <nav className="text-xs text-muted-foreground">
        <Link to="/policies" className="hover:underline">
          Policies
        </Link>
        <span className="mx-1">/</span>
        <span className="font-medium">
          {mode === 'create' ? 'New policy' : basePolicy ? `${basePolicy.name} / New version` : 'New version'}
        </span>
      </nav>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="space-y-1">
          <h2 className="text-base font-semibold">{title}</h2>
          <p className="text-xs text-muted-foreground">
            Follow the steps to configure the policy definition.
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={() => navigate('/policies')}>
          Cancel
        </Button>
      </div>

      <div className="space-y-4">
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

        <form ref={wizardFormRef} onSubmit={handleSubmit} className="space-y-4">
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
                  {mode === 'create'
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
                <div className="space-y-1">
                  <div className="font-medium">Name</div>
                  <div className="text-muted-foreground">{wizardName || '—'}</div>
                </div>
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

          {wizardError && <p className="text-xs text-destructive">{wizardError}</p>}

          <div className="flex items-center justify-between pt-2">
            <Button
              type="button"
              variant="ghost"
              onClick={() => navigate('/policies')}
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
                    : mode === 'create'
                    ? 'Submit policy'
                    : 'Submit version'}
                </Button>
              )}
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};

export default PolicyWizardPage;

