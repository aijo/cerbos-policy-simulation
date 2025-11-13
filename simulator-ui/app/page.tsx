"use client";
import { useEffect, useMemo, useState } from "react";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { list as listScenarios, load as loadScenario, save as saveScenario, remove as removeScenario } from "@/lib/scenarios";
import TestPresets from "@/components/TestPresets";


export default function Page() {
  const [principalId, setPrincipalId] = useState("user:123");
  const [roles, setRoles] = useState("employee");
  const [pAttr, setPAttr] = useState("{\n  \"department\": \"engineering\"\n}");
  const [resourceKind, setResourceKind] = useState("document");
  const [resourceId, setResourceId] = useState("doc:1");
  const [rAttr, setRAttr] = useState("{\n  \"status\": \"draft\"\n}");
  const [action, setAction] = useState("read");
  const [includeMeta, setIncludeMeta] = useState(true);

  const [resp, setResp] = useState<any>(null);
  const [plan, setPlan] = useState<any>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const principal = useMemo(() => {
    try {
      return { id: principalId, roles: roles.split(",").map(s=>s.trim()).filter(Boolean), attr: JSON.parse(pAttr || "{}") };
    } catch { return null; }
  }, [principalId, roles, pAttr]);

  const resource = useMemo(() => {
    try {
      return { id: resourceId, kind: resourceKind, attr: JSON.parse(rAttr || "{}") };
    } catch { return null; }
  }, [resourceId, resourceKind, rAttr]);

  const decision = useMemo(() => {
    const a = action;
    const res = resp?.results?.[0];
    const eff = res?.actions?.[a];
    return eff === "EFFECT_ALLOW" ? "ALLOW" : eff ? "DENY" : null;
  }, [resp, action]);

  const matchedPolicy = resp?.results?.[0]?.meta?.actions?.[action]?.matchedPolicy;
  const derivedRoles = resp?.results?.[0]?.meta?.effectiveDerivedRoles || [];

  async function run() {
    setError(null); setBusy(true); setResp(null); setPlan(null);
    if (!principal || !resource) { setError("Invalid JSON in attributes"); setBusy(false); return; }
    try {
      const body = { principal, resource, action, includeMeta };
      const r = await fetch("/api/check", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const data = await r.json();
      if (!r.ok) throw new Error(data?.error || "Check failed");
      setResp(data);
      const p = await fetch("/api/plan", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const pData = await p.json();
      setPlan(pData);
    } catch (e: any) {
      setError(e?.message || "Unknown error");
    } finally { setBusy(false); }
  }

  const [scenarioName, setScenarioName] = useState("");
  const [scenarioList, setScenarioList] = useState<string[]>([]);
  useEffect(() => { setScenarioList(listScenarios()); }, []);

  function save() {
    if (!scenarioName) return;
    if (!principal || !resource) return;
    saveScenario({ name: scenarioName, principal, resource, action });
    setScenarioList(listScenarios());
  }

  function load(name: string) {
    const s = loadScenario(name); if (!s) return;
    setPrincipalId(s.principal.id);
    setRoles(s.principal.roles.join(","));
    setPAttr(JSON.stringify(s.principal.attr, null, 2));
    setResourceKind(s.resource.kind);
    setResourceId(s.resource.id);
    setRAttr(JSON.stringify(s.resource.attr, null, 2));
    setAction(s.action);
  }

  function del(name: string) {
    removeScenario(name); setScenarioList(listScenarios());
  }

  function applyPreset(p: any) {
    try {
      setPrincipalId(p?.principal?.id || "");
      setRoles((p?.principal?.roles || []).join(","));
      setPAttr(JSON.stringify(p?.principal?.attr || {}, null, 2));
      setResourceKind(p?.resource?.kind || "");
      setResourceId(p?.resource?.id || "");
      setRAttr(JSON.stringify(p?.resource?.attr || {}, null, 2));
      setAction(p?.action || "");
    } catch {}
  }


  return (
    <div className="grid gap-6 md:grid-cols-2">
      <div className="md:col-span-2">
        <TestPresets onSelect={applyPreset} />
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Input</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div>
            <Label>Principal ID</Label>
            <Input value={principalId} onChange={e=>setPrincipalId(e.target.value)} placeholder="user:123" />
          </div>
          <div>
            <Label>Roles (comma-separated)</Label>
            <Input value={roles} onChange={e=>setRoles(e.target.value)} placeholder="employee,manager" />
          </div>
          <div>
            <Label>Principal Attributes (JSON)</Label>
            <Textarea value={pAttr} onChange={e=>setPAttr(e.target.value)} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Resource Kind</Label>
              <Input value={resourceKind} onChange={e=>setResourceKind(e.target.value)} placeholder="document" />
            </div>
            <div>
              <Label>Resource ID</Label>
              <Input value={resourceId} onChange={e=>setResourceId(e.target.value)} placeholder="doc:1" />
            </div>
          </div>
          <div>
            <Label>Resource Attributes (JSON)</Label>
            <Textarea value={rAttr} onChange={e=>setRAttr(e.target.value)} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Action</Label>
              <Input value={action} onChange={e=>setAction(e.target.value)} placeholder="read" />
            </div>
            <label className="flex items-end gap-2 text-sm">
              <input type="checkbox" checked={includeMeta} onChange={e=>setIncludeMeta(e.target.checked)} /> includeMeta
            </label>
          </div>
          <div className="flex gap-2 pt-2">
            <Button onClick={run} disabled={busy}>Run check</Button>
            {error && <span className="text-red-600 text-sm">{error}</span>}
          </div>
        </CardContent>
        <CardFooter className="flex flex-col gap-2 items-start">
          <div className="flex w-full gap-2 items-end">
            <Input placeholder="Scenario name" value={scenarioName} onChange={e=>setScenarioName(e.target.value)} />
            <Button variant="secondary" onClick={save}>Save</Button>
          </div>
          <div className="w-full">
            <Label>Saved scenarios</Label>
            <div className="mt-2 grid grid-cols-2 gap-2">
              {scenarioList.map(n => (
                <div key={n} className="flex items-center justify-between rounded border p-2 text-sm">
                  <button className="underline" onClick={()=>load(n)}>{n}</button>
                  <button className="text-red-600" onClick={()=>del(n)}>Delete</button>
                </div>
              ))}
              {scenarioList.length===0 && <div className="text-sm text-muted-foreground">No saved scenarios</div>}
            </div>
          </div>
        </CardFooter>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Result</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {decision && (
            <Badge className={decision==="ALLOW"?"bg-green-600 text-white":"bg-red-600 text-white"}>{decision}</Badge>
          )}
          {matchedPolicy && <div className="text-sm">Matched Policy: <span className="font-mono">{matchedPolicy}</span></div>}
          {derivedRoles?.length>0 && <div className="text-sm">Derived Roles: <span className="font-mono">{derivedRoles.join(", ")}</span></div>}
          {plan?.meta?.filterDebug && (
            <div className="text-sm">
              Condition (plan):
              <pre className="mt-1 rounded bg-muted p-2 text-xs whitespace-pre-wrap">{plan.meta.filterDebug}</pre>
            </div>
          )}
          <div>
            <Label>Request</Label>
            <pre className="mt-1 max-h-60 overflow-auto rounded bg-muted p-2 text-xs">
{JSON.stringify({ principal, resource, action, includeMeta }, null, 2)}
            </pre>
          </div>
          {resp && (
            <div>
              <Label>Response</Label>
              <pre className="mt-1 max-h-60 overflow-auto rounded bg-muted p-2 text-xs">{JSON.stringify(resp, null, 2)}</pre>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

