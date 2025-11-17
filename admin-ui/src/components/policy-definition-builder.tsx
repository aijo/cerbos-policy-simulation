import * as React from 'react';
import { Input } from './ui/input';
import { Label } from './ui/label';
import { Textarea } from './ui/textarea';
import { Checkbox } from './ui/checkbox';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select';
import { Button } from './ui/button';
import type { PolicyKind } from '../types/policy';

const COMMON_ACTIONS = ['read', 'create', 'update', 'delete', 'approve', 'list'];
const COMMON_ROLES = ['employee', 'manager', 'admin'];

type Mode = 'form' | 'json';

type Effect = 'EFFECT_ALLOW' | 'EFFECT_DENY';

interface ResourceRuleForm { actions: string[]; roles: string[]; effect: Effect; condition: string; }
interface ResourceFormState { resource: string; rules: ResourceRuleForm[]; }

interface PrincipalRuleForm { resource: string; actions: string[]; effect: Effect; }
interface PrincipalFormState { principal: string; rules: PrincipalRuleForm[]; }

interface DerivedRoleForm { name: string; parentRoles: string[]; condition: string; }
interface DerivedFormState { setName: string; roles: DerivedRoleForm[]; }

interface PolicyDefinitionBuilderProps { kind: PolicyKind; initialDefinition?: any; }

export const PolicyDefinitionBuilder: React.FC<PolicyDefinitionBuilderProps> = ({ kind, initialDefinition }) => {
  const [mode, setMode] = React.useState<Mode>('form');
  const [json, setJson] = React.useState('');
  const [jsonError, setJsonError] = React.useState<string | null>(null);

  const [resourceForm, setResourceForm] = React.useState<ResourceFormState>({
    resource: '',
    rules: [{ actions: ['read'], roles: ['employee'], effect: 'EFFECT_ALLOW', condition: '' }],
  });

  const [principalForm, setPrincipalForm] = React.useState<PrincipalFormState>({
    principal: '',
    rules: [{ resource: 'document', actions: ['read'], effect: 'EFFECT_ALLOW' }],
  });

  const [derivedForm, setDerivedForm] = React.useState<DerivedFormState>({
    setName: 'custom_derived_roles',
    roles: [{ name: 'custom_role', parentRoles: ['employee'], condition: '' }],
  });

  const buildFromForms = React.useCallback(() => {
    if (kind === 'resource') {
      const def = {
        apiVersion: 'api.cerbos.dev/v1',
        resourcePolicy: {
          resource: resourceForm.resource || 'resource',
          rules: resourceForm.rules.map((r) => ({
            actions: r.actions,
            roles: r.roles,
            effect: r.effect,
            ...(r.condition
              ? { condition: { match: { expr: r.condition } } }
              : {}),
          })),
        },
      };
      setJson(JSON.stringify(def, null, 2));
      setJsonError(null);
      return;
    }
    if (kind === 'principal') {
      const def = {
        apiVersion: 'api.cerbos.dev/v1',
        principalPolicy: {
          principal: principalForm.principal || 'user',
          rules: principalForm.rules.map((r) => ({
            resource: r.resource || 'resource',
            actions: r.actions.map((a) => ({ name: a, effect: r.effect })),
          })),
        },
      };
      setJson(JSON.stringify(def, null, 2));
      setJsonError(null);
      return;
    }
    if (kind === 'derived_roles') {
      const def = {
        apiVersion: 'api.cerbos.dev/v1',
        derivedRoles: {
          name: derivedForm.setName || 'derived_roles',
          definitions: derivedForm.roles.map((r) => ({
            name: r.name,
            parentRoles: r.parentRoles,
            ...(r.condition
              ? { condition: { match: { expr: r.condition } } }
              : {}),
          })),
        },
      };
      setJson(JSON.stringify(def, null, 2));
      setJsonError(null);
      return;
    }
  }, [kind, resourceForm, principalForm, derivedForm]);

  React.useEffect(() => {
    if (!initialDefinition) return;
    try {
      if (kind === 'resource' && initialDefinition.resourcePolicy) {
        const rp = initialDefinition.resourcePolicy;
        setResourceForm({
          resource: rp.resource || '',
          rules: (rp.rules || []).map((r: any) => ({
            actions: r.actions || [],
            roles: r.roles || [],
            effect: (r.effect as Effect) || 'EFFECT_ALLOW',
            condition: r.condition?.match?.expr || '',
          })),
        });
      } else if (kind === 'principal' && initialDefinition.principalPolicy) {
        const pp = initialDefinition.principalPolicy;
        setPrincipalForm({
          principal: pp.principal || '',
          rules: (pp.rules || []).map((r: any) => ({
            resource: r.resource || '',
            actions: (r.actions || []).map((a: any) => a.name),
            effect: (r.actions?.[0]?.effect as Effect) || 'EFFECT_ALLOW',
          })),
        });
      } else if (kind === 'derived_roles' && initialDefinition.derivedRoles) {
        const dr = initialDefinition.derivedRoles;
        setDerivedForm({
          setName: dr.name || 'derived_roles',
          roles: (dr.definitions || []).map((d: any) => ({
            name: d.name,
            parentRoles: d.parentRoles || [],
            condition: d.condition?.match?.expr || '',
          })),
        });
      }
      setJson(JSON.stringify(initialDefinition, null, 2));
      setJsonError(null);
    } catch (e: any) {
      setJsonError(e.message);
    }
  }, [kind, initialDefinition]);

  React.useEffect(() => {
    if (initialDefinition) return;
    buildFromForms();
  }, [kind, resourceForm, principalForm, derivedForm, initialDefinition, buildFromForms]);

  const toggleAction = (list: string[], value: string) =>
    list.includes(value) ? list.filter((a) => a !== value) : [...list, value];

  const toggleRole = (list: string[], value: string) =>
    list.includes(value) ? list.filter((r) => r !== value) : [...list, value];

  const prettifyJson = () => {
    try {
      const obj = JSON.parse(json || '{}');
      setJson(JSON.stringify(obj, null, 2));
      setJsonError(null);
    } catch (e: any) {
      setJsonError(e.message);
    }
  };

  const syncFormFromJson = React.useCallback(() => {
    if (!json) return;
    try {
      const parsed = JSON.parse(json);
      if (kind === 'resource' && parsed.resourcePolicy) {
        const rp = parsed.resourcePolicy;
        setResourceForm({
          resource: rp.resource || '',
          rules: (rp.rules || []).map((r: any) => ({
            actions: r.actions || [],
            roles: r.roles || [],
            effect: (r.effect as Effect) || 'EFFECT_ALLOW',
            condition: r.condition?.match?.expr || '',
          })),
        });
      } else if (kind === 'principal' && parsed.principalPolicy) {
        const pp = parsed.principalPolicy;
        setPrincipalForm({
          principal: pp.principal || '',
          rules: (pp.rules || []).map((r: any) => ({
            resource: r.resource || '',
            actions: (r.actions || []).map((a: any) => a.name),
            effect: (r.actions?.[0]?.effect as Effect) || 'EFFECT_ALLOW',
          })),
        });
      } else if (kind === 'derived_roles' && parsed.derivedRoles) {
        const dr = parsed.derivedRoles;
        setDerivedForm({
          setName: dr.name || 'derived_roles',
          roles: (dr.definitions || []).map((d: any) => ({
            name: d.name,
            parentRoles: d.parentRoles || [],
            condition: d.condition?.match?.expr || '',
          })),
        });
      }
      setJsonError(null);
    } catch (e: any) {
      setJsonError(e.message);
    }
  }, [json, kind]);

  const applySchemaTemplate = (template: 'resource' | 'principal') => {
    const base =
      template === 'resource'
        ? { id: 'resource', definition: { type: 'object', properties: { id: { type: 'string' } } } }
        : { id: 'principal', definition: { type: 'object', properties: { id: { type: 'string' } } } };
    setJson(JSON.stringify(base, null, 2));
    setJsonError(null);
  };

  const renderResourceForm = () => (
    <div className="space-y-3">
      <div className="space-y-1">
        <Label className="text-xs">Resource kind</Label>
        <Input
          value={resourceForm.resource}
          onChange={(e) => setResourceForm({ ...resourceForm, resource: e.target.value })}
          placeholder="document, customer, ..."
        />
      </div>
      <div className="space-y-2">
        <div className="text-xs font-semibold">Rules</div>
        {resourceForm.rules.map((rule, idx) => (
          <div key={idx} className="space-y-2 rounded-md border p-2">
            <div className="text-[11px] font-medium">Rule {idx + 1}</div>
            <div className="flex flex-wrap gap-2 text-[11px]">
              {COMMON_ACTIONS.map((a) => (
                <label key={a} className="flex items-center gap-1">
                  <Checkbox
                    checked={rule.actions.includes(a)}
                    onCheckedChange={() => {
                      const rules = [...resourceForm.rules];
                      rules[idx] = { ...rule, actions: toggleAction(rule.actions, a) };
                      setResourceForm({ ...resourceForm, rules });
                    }}
                  />
                  <span>{a}</span>
                </label>
              ))}
            </div>
            <div className="flex flex-wrap gap-2 text-[11px]">
              {COMMON_ROLES.map((r) => (
                <label key={r} className="flex items-center gap-1">
                  <Checkbox
                    checked={rule.roles.includes(r)}
                    onCheckedChange={() => {
                      const rules = [...resourceForm.rules];
                      rules[idx] = { ...rule, roles: toggleRole(rule.roles, r) };
                      setResourceForm({ ...resourceForm, rules });
                    }}
                  />
                  <span>{r}</span>
                </label>
              ))}
            </div>
            <div className="space-y-1">
              <Label className="text-[11px]">Condition (CEL)</Label>
              <Textarea
                value={rule.condition}
                onChange={(e) => {
                  const rules = [...resourceForm.rules];
                  rules[idx] = { ...rule, condition: e.target.value };
                  setResourceForm({ ...resourceForm, rules });
                }}
                placeholder="resource.attr.owner == principal.id"
                className="text-[11px]"
              />
            </div>
          </div>
        ))}
        <Button
          type="button"
          variant="outline"
          size="xs"
          onClick={() =>
            setResourceForm({
              ...resourceForm,
              rules: [...resourceForm.rules, { actions: ['read'], roles: ['employee'], effect: 'EFFECT_ALLOW', condition: '' }],
            })
          }
        >
          Add rule
        </Button>
      </div>
      <Button type="button" size="xs" onClick={buildFromForms}>
        Build JSON
      </Button>
    </div>
  );

  const renderPrincipalForm = () => (
    <div className="space-y-3">
      <div className="space-y-1">
        <Label className="text-xs">Principal</Label>
        <Input
          value={principalForm.principal}
          onChange={(e) => setPrincipalForm({ ...principalForm, principal: e.target.value })}
          placeholder="user:123, admin, *"
        />
      </div>
      <div className="space-y-2">
        <div className="text-xs font-semibold">Rules</div>
        {principalForm.rules.map((rule, idx) => (
          <div key={idx} className="space-y-2 rounded-md border p-2">
            <div className="space-y-1">
              <Label className="text-[11px]">Resource</Label>
              <Input
                value={rule.resource}
                onChange={(e) => {
                  const rules = [...principalForm.rules];
                  rules[idx] = { ...rule, resource: e.target.value };
                  setPrincipalForm({ ...principalForm, rules });
                }}
                placeholder="document, *"
              />
            </div>
            <div className="flex flex-wrap gap-2 text-[11px]">
              {COMMON_ACTIONS.map((a) => (
                <label key={a} className="flex items-center gap-1">
                  <Checkbox
                    checked={rule.actions.includes(a)}
                    onCheckedChange={() => {
                      const rules = [...principalForm.rules];
                      rules[idx] = { ...rule, actions: toggleAction(rule.actions, a) };
                      setPrincipalForm({ ...principalForm, rules });
                    }}
                  />
                  <span>{a}</span>
                </label>
              ))}
            </div>
            <div className="space-y-1">
              <Label className="text-[11px]">Effect</Label>
              <Select
                value={rule.effect}
                onValueChange={(value) => {
                  const rules = [...principalForm.rules];
                  rules[idx] = { ...rule, effect: value as Effect };
                  setPrincipalForm({ ...principalForm, rules });
                }}
              >
                <SelectTrigger className="h-7 text-[11px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="EFFECT_ALLOW">ALLOW</SelectItem>
                  <SelectItem value="EFFECT_DENY">DENY</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        ))}
        <Button
          type="button"
          variant="outline"
          size="xs"
          onClick={() =>
            setPrincipalForm({
              ...principalForm,
              rules: [...principalForm.rules, { resource: 'resource', actions: ['read'], effect: 'EFFECT_ALLOW' }],
            })
          }
        >
          Add rule
        </Button>
      </div>
      <Button type="button" size="xs" onClick={buildFromForms}>
        Build JSON
      </Button>
    </div>
  );

  const renderDerivedForm = () => (
    <div className="space-y-3">
      <div className="space-y-1">
        <Label className="text-xs">Derived roles set name</Label>
        <Input
          value={derivedForm.setName}
          onChange={(e) => setDerivedForm({ ...derivedForm, setName: e.target.value })}
          placeholder="document_roles"
        />
      </div>
      <div className="space-y-2">
        <div className="text-xs font-semibold">Derived roles</div>
        {derivedForm.roles.map((role, idx) => (
          <div key={idx} className="space-y-2 rounded-md border p-2">
            <div className="space-y-1">
              <Label className="text-[11px]">Role name</Label>
              <Input
                value={role.name}
                onChange={(e) => {
                  const roles = [...derivedForm.roles];
                  roles[idx] = { ...role, name: e.target.value };
                  setDerivedForm({ ...derivedForm, roles });
                }}
              />
            </div>
            <div className="flex flex-wrap gap-2 text-[11px]">
              {COMMON_ROLES.map((r) => (
                <label key={r} className="flex items-center gap-1">
                  <Checkbox
                    checked={role.parentRoles.includes(r)}
                    onCheckedChange={() => {
                      const roles = [...derivedForm.roles];
                      roles[idx] = { ...role, parentRoles: toggleRole(role.parentRoles, r) };
                      setDerivedForm({ ...derivedForm, roles });
                    }}
                  />
                  <span>{r}</span>
                </label>
              ))}
            </div>
            <div className="space-y-1">
              <Label className="text-[11px]">Condition (CEL)</Label>
              <Textarea
                value={role.condition}
                onChange={(e) => {
                  const roles = [...derivedForm.roles];
                  roles[idx] = { ...role, condition: e.target.value };
                  setDerivedForm({ ...derivedForm, roles });
                }}
                placeholder="principal.attr.department == resource.attr.department"
                className="text-[11px]"
              />
            </div>
          </div>
        ))}
        <Button
          type="button"
          variant="outline"
          size="xs"
          onClick={() =>
            setDerivedForm({
              ...derivedForm,
              roles: [...derivedForm.roles, { name: 'custom_role', parentRoles: ['employee'], condition: '' }],
            })
          }
        >
          Add role
        </Button>
      </div>
      <Button type="button" size="xs" onClick={buildFromForms}>
        Build JSON
      </Button>
    </div>
  );

  const renderSchemaJson = () => (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <Label className="text-xs">Schema JSON</Label>
        <div className="flex gap-2">
          <Select onValueChange={(v) => applySchemaTemplate(v as 'resource' | 'principal')}>
            <SelectTrigger className="h-7 w-40 text-[11px]">
              <SelectValue placeholder="Templates" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="resource">Resource schema template</SelectItem>
              <SelectItem value="principal">Principal schema template</SelectItem>
            </SelectContent>
          </Select>
          <Button type="button" size="xs" variant="outline" onClick={prettifyJson}>
            Prettify
          </Button>
        </div>
      </div>
      <Textarea
        value={json}
        onChange={(e) => setJson(e.target.value)}
        className="h-48 text-[11px] font-mono"
        placeholder='{"id":"resource","definition":{...}}'
      />
    </div>
  );

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <Label className="text-xs">Definition</Label>
        {kind !== 'schema' && (
          <div className="inline-flex gap-1 rounded-md border bg-muted p-0.5">
            <Button
              type="button"
              size="xs"
              variant={mode === 'form' ? 'default' : 'ghost'}
              onClick={() => {
                syncFormFromJson();
                setMode('form');
              }}
            >
              Form view
            </Button>
            <Button
              type="button"
              size="xs"
              variant={mode === 'json' ? 'default' : 'ghost'}
              onClick={() => setMode('json')}
            >
              JSON view
            </Button>
          </div>
        )}
      </div>

      {kind === 'schema' ? (
        renderSchemaJson()
      ) : mode === 'form' ? (
        kind === 'resource' ? (
          renderResourceForm()
        ) : kind === 'principal' ? (
          renderPrincipalForm()
        ) : (
          renderDerivedForm()
        )
      ) : (
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <Label className="text-xs">Definition JSON</Label>
            <Button type="button" size="xs" variant="outline" onClick={prettifyJson}>
              Prettify
            </Button>
          </div>
          <Textarea
            value={json}
            onChange={(e) => setJson(e.target.value)}
            className="h-48 text-[11px] font-mono"
            placeholder='{"apiVersion":"api.cerbos.dev/v1", ...}'
          />
        </div>
      )}

      {jsonError && <p className="text-[11px] text-red-600">JSON error: {jsonError}</p>}

      <textarea name="definition" value={json} readOnly className="hidden" />
    </div>
  );
};

