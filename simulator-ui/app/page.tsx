"use client";
import { useEffect, useMemo, useState } from "react";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { list as listScenarios, load as loadScenario, save as saveScenario, remove as removeScenario } from "@/lib/scenarios";
import TestReference from "@/components/TestReference";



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
  const [expectedFromPreset, setExpectedFromPreset] = useState<string | null>(null);
  const [actionsMulti, setActionsMulti] = useState<string[]>(["read"]);
  const pAttrInvalid = useMemo(() => { try { JSON.parse(pAttr || "{}"); return false; } catch { return true; } }, [pAttr]);
  const rAttrInvalid = useMemo(() => { try { JSON.parse(rAttr || "{}"); return false; } catch { return true; } }, [rAttr]);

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

  const decisionsByAction: Record<string, string> = useMemo(() => {
    const res = resp?.results?.[0];
    const out: Record<string, string> = {};
    for (const a of actionsMulti || []) {
      const eff = res?.actions?.[a];
      out[a] = eff === "EFFECT_ALLOW" ? "ALLOW" : eff ? "DENY" : "";
    }
    return out;
  }, [resp, actionsMulti]);

  const decision = useMemo(() => decisionsByAction[action] || null, [decisionsByAction, action]);

  const matchedPolicy = resp?.results?.[0]?.meta?.actions?.[action]?.matchedPolicy;
  const derivedRoles = resp?.results?.[0]?.meta?.effectiveDerivedRoles || [];

  async function run() {
    setError(null); setBusy(true); setResp(null); setPlan(null);
    if (!principal || !resource) { setError("Invalid JSON in attributes"); setBusy(false); return; }
    try {
      const acts = actionsMulti && actionsMulti.length ? actionsMulti : [action];
      const body: any = { principal, resource, actions: acts, includeMeta };
      const r = await fetch("/api/check", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const data = await r.json();
      if (!r.ok) throw new Error(data?.error || "Check failed");
      setResp(data);
      if (acts.length === 1) {
        const planBody = { principal, resource, action: acts[0], includeMeta };
        const p = await fetch("/api/plan", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(planBody) });
        const pData = await p.json();
        setPlan(pData);
      }
      // Save to history
      try {
        const item = { ts: Date.now(), principal, resource, actions: acts, response: data };
        const key = "cerbos_history_v1";
        const prev = JSON.parse(localStorage.getItem(key) || "[]");
        prev.unshift(item);
        const latest = prev.slice(0, 20);
        localStorage.setItem(key, JSON.stringify(latest));
        setHistory(latest);
      } catch {}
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

  // Presets (YAML) integration with saved scenarios
  const [presetList, setPresetList] = useState<any[]>([]);
  const [presetError, setPresetError] = useState<string | null>(null);
  const [scenarioFilter, setScenarioFilter] = useState<"all"|"saved"|"yaml">("all");
  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const r = await fetch("/api/test-presets", { cache: "no-store" });
        const data = await r.json();
        if (!r.ok) throw new Error(data?.error || "Failed to load presets");
        if (mounted) setPresetList(data?.presets || []);
      } catch (e: any) {

        if (mounted) setPresetError(e?.message || "Failed to load presets");
      }
    })();
    return () => { mounted = false; };
  }, []);

  const savedItems = useMemo(() => scenarioList.map(n => ({ type: "saved" as const, name: n })), [scenarioList]);
  const presetItems = useMemo(() => (presetList || []).map((p: any) => ({ type: "yaml" as const, preset: p })), [presetList]);

  // Tab between Scenarios and History
  const [scenarioTab, setScenarioTab] = useState<"scenarios"|"history">("scenarios");

  const combinedItems = useMemo(() => {
    if (scenarioFilter === "saved") return savedItems;
    if (scenarioFilter === "yaml") return presetItems;
    return [...savedItems, ...presetItems];
  }, [savedItems, presetItems, scenarioFilter]);

  function load(name: string) {
    const s = loadScenario(name); if (!s) return;
    setPrincipalId(s.principal.id);
    setRoles(s.principal.roles.join(","));
    setPAttr(JSON.stringify(s.principal.attr, null, 2));
    setResourceKind(s.resource.kind);
    setResourceId(s.resource.id);
    setRAttr(JSON.stringify(s.resource.attr, null, 2));
    setAction(s.action);
    setExpectedFromPreset(null);
  }

  function clearForm() {
    setPrincipalId(""); setRoles(""); setPAttr("{}");
    setResourceKind(""); setResourceId(""); setRAttr("{}"); setAction(""); setActionsMulti([]);
  }

  function copyCurl() {
    try {
      const body = JSON.stringify({ principal, resource, actions: actionsMulti?.length?actionsMulti:[action], includeMeta }, null, 2);
      const curl = `curl -s -X POST http://localhost:3000/api/check \\\n  -H 'Content-Type: application/json' \\\n  -d '${body.replace(/'/g, "'\\''")}'`;
      navigator.clipboard.writeText(curl);
      alert("Copied cURL to clipboard");
    } catch {}
  }




  const [history, setHistory] = useState<any[]>([]);
  useEffect(() => {
    try { const key = "cerbos_history_v1"; setHistory(JSON.parse(localStorage.getItem(key) || "[]")); } catch {}
  }, []);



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
      setActionsMulti([p?.action || "read"]);
      setExpectedFromPreset(p?.expected || null);
    } catch {}
  }
  function applyPrincipalRef(p: any) {
    try {
      setPrincipalId(p?.id || "");
      setRoles((p?.roles || []).join(","));
      setPAttr(JSON.stringify(p?.attr || {}, null, 2));
    } catch {}
  }
  function loadFromHistory(item: any) {
    try {
      const p = item?.principal; const r = item?.resource;
      if (p) {
        setPrincipalId(p.id || "");
        setRoles((p.roles || []).join(","));
        setPAttr(JSON.stringify(p.attr || {}, null, 2));
      }
      if (r) {
        setResourceKind(r.kind || "");
        setResourceId(r.id || "");
        setRAttr(JSON.stringify(r.attr || {}, null, 2));
      }
      const acts = Array.isArray(item?.actions) && item.actions.length ? item.actions.map((a:any)=>String(a)) : (action?[action]:[]);
      setActionsMulti(acts.length?acts:["read"]);
      setAction(acts[0] || "read");
      setExpectedFromPreset(null);
    } catch {}
  }


  function applyResourceRef(r: any) {
    try {
      setResourceKind(r?.kind || "");
      setResourceId(r?.id || "");
      setRAttr(JSON.stringify(r?.attr || {}, null, 2));
    } catch {}
  }



  return (
    <div className="grid gap-6 md:grid-cols-2">


      <div className="md:col-span-2">
        <TestReference onPickPrincipal={applyPrincipalRef} onPickResource={applyResourceRef} />
      </div>

      {/* Playground form */}
      <Card>
        <CardHeader>
          <CardTitle>Input</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div>
            <Label>Principal ID</Label>
            <Input value={principalId} onChange={e=>setPrincipalId(e.target.value)} placeholder="user:123" />
            <div className="text-xs text-muted-foreground mt-1">Format: namespace:id (e.g., user:123)</div>
          </div>
          <div>
            <Label>Roles (comma-separated)</Label>
            <Input value={roles} onChange={e=>setRoles(e.target.value)} placeholder="employee,manager" />
            <div className="text-xs text-muted-foreground mt-1">Common: employee, manager, admin</div>
          </div>
          <div>
            <Label>Principal Attributes (JSON)</Label>
            <Textarea className={pAttrInvalid?"border-red-500":""} value={pAttr} onChange={e=>setPAttr(e.target.value)} />
            <div className="text-xs mt-1">
              {pAttrInvalid ? <span className="text-red-600">Invalid JSON</span> : <span className="text-muted-foreground">Example: {`{"department":"engineering","company":"acme"}`}</span>}
            </div>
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
            <Textarea className={rAttrInvalid?"border-red-500":""} value={rAttr} onChange={e=>setRAttr(e.target.value)} />
            <div className="text-xs mt-1">
              {rAttrInvalid ? <span className="text-red-600">Invalid JSON</span> : <span className="text-muted-foreground">Example: {`{"status":"draft","department":"engineering"}`}</span>}
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Primary action (for plan)</Label>
              <Input value={action} onChange={e=>setAction(e.target.value)} placeholder="read" />
            </div>
            <label className="flex items-end gap-2 text-sm">
              <input type="checkbox" checked={includeMeta} onChange={e=>setIncludeMeta(e.target.checked)} /> includeMeta
            </label>
          </div>
          <div>
            <Label>Common actions</Label>
            <div className="mt-1 grid grid-cols-3 gap-2 text-sm">
              {(["read","create","update","delete","approve","list"]).map(a => (
                <label key={a} className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={actionsMulti.includes(a)}
                    onChange={(e)=>{
                      setActionsMulti(prev=> e.target.checked ? Array.from(new Set([...prev,a])) : prev.filter(x=>x!==a));
                      if (e.target.checked) setAction(a);
                    }}
                  /> {a}
                </label>
              ))}
            </div>
            <div className="text-xs text-muted-foreground mt-1">You can still type any custom action above. Multiple actions are sent to Check; Plan runs only for the primary action.</div>
          </div>
          <div className="flex gap-2 pt-2 flex-wrap">
            <Button onClick={run} disabled={busy}>{busy?"Running…":"Run check"}</Button>
            <Button variant="secondary" onClick={copyCurl}>Copy as cURL</Button>
            <Button variant="secondary" onClick={clearForm}>Clear form</Button>
            {error && <span className="text-red-600 text-sm">{error}</span>}
          </div>
        </CardContent>
        <CardFooter className="flex flex-col gap-2 items-start">
          <div className="flex w-full gap-2 items-end">
            <Input placeholder="Scenario name" value={scenarioName} onChange={e=>setScenarioName(e.target.value)} />
            <Button variant="secondary" onClick={save}>Save</Button>
          </div>
          <div className="w-full">
            <div className="flex items-center justify-between">
              <div className="flex gap-1">
                <Button size="sm" variant={scenarioTab==='scenarios'?'default':'secondary'} onClick={()=>setScenarioTab('scenarios')}>Scenarios</Button>
                <Button size="sm" variant={scenarioTab==='history'?'default':'secondary'} onClick={()=>setScenarioTab('history')}>History</Button>
              </div>
              {scenarioTab==='scenarios' && (
                <div className="flex gap-1">
                  <Button size="sm" variant={scenarioFilter==='all'?'default':'secondary'} onClick={()=>setScenarioFilter('all')}>All</Button>
                  <Button size="sm" variant={scenarioFilter==='saved'?'default':'secondary'} onClick={()=>setScenarioFilter('saved')}>Saved</Button>
                  <Button size="sm" variant={scenarioFilter==='yaml'?'default':'secondary'} onClick={()=>setScenarioFilter('yaml')}>Presets</Button>
                </div>
              )}
            </div>
            {scenarioTab==='scenarios' && presetError && <div className="text-xs text-red-600 mt-1">{presetError}</div>}

            {scenarioTab==='scenarios' ? (
              <div className="mt-2 max-h-60 overflow-y-auto overflow-x-hidden grid gap-2">
                {combinedItems.map((item) => (
                  item.type === 'saved' ? (
                    <div key={`s:${item.name}`} className="flex justify-between gap-2 rounded border p-2 text-sm">
                      <div className="flex items-start gap-2 min-w-0 flex-1">
                        <Badge className="shrink-0 bg-muted text-foreground">Saved</Badge>
                        <span
                          className="font-mono whitespace-normal break-words overflow-hidden line-clamp-2 leading-snug"
                          title={item.name}
                        >
                          {item.name}
                        </span>
                      </div>
                      <div className="flex gap-2 shrink-0 self-center">
                        <Button size="sm" variant="secondary" onClick={()=>{ load(item.name); setExpectedFromPreset(null); }}>Load</Button>
                        <Button size="sm" variant="destructive" onClick={()=>del(item.name)}>Delete</Button>
                      </div>
                    </div>
                  ) : (
                    <div key={`p:${item.preset.id}`} className="flex justify-between gap-2 rounded border p-2 text-sm">
                      <div className="flex items-start gap-2 min-w-0 flex-1">
                        <Badge className="shrink-0 bg-purple-600 text-white">YAML</Badge>
                        <span
                          className="whitespace-normal break-words overflow-hidden line-clamp-2 leading-snug"
                          title={item.preset.label}
                        >
                          {item.preset.label}
                        </span>
                      </div>
                      <div className="flex gap-2 shrink-0 self-center">
                        <Button size="sm" onClick={()=>applyPreset(item.preset)}>Load</Button>
                      </div>
                    </div>
                  )
                ))}
                {combinedItems.length===0 && <div className="text-sm text-muted-foreground">No scenarios to show</div>}
              </div>
            ) : (
              <div className="mt-2 max-h-60 overflow-y-auto overflow-x-hidden grid gap-2 text-xs">
                {history && history.length>0 ? (
                  history.map((h, idx) => (
                    <div key={h.ts || idx} className="flex items-start justify-between gap-2 rounded border p-2">
                      <div className="grid gap-1 min-w-0 flex-1">
                        <div className="text-muted-foreground truncate" title={new Date(h.ts).toLocaleString()}>{new Date(h.ts).toLocaleString()}</div>
                        <div className="whitespace-normal break-words overflow-hidden line-clamp-2" title={`${h?.principal?.id} → ${h?.resource?.kind}:${h?.resource?.id}`}>
                          <span className="font-mono">{h?.principal?.id}</span> → <span className="font-mono">{h?.resource?.kind}:{h?.resource?.id}</span>
                        </div>
                        <div className="whitespace-normal break-words overflow-hidden line-clamp-2" title={(h.actions||[]).join(', ')}>
                          actions: <span className="font-mono">{(h.actions||[]).join(', ')}</span>
                        </div>
                      </div>
                      <div className="shrink-0 self-center">
                        <Button size="sm" variant="secondary" onClick={()=>loadFromHistory(h)}>Use</Button>
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="text-sm text-muted-foreground">Run some checks to populate history.</div>
                )}
              </div>
            )}
          </div>
        </CardFooter>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Result</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {/* Expected vs Actual */}
          {expectedFromPreset && (

            <div className="text-sm flex gap-4 items-center">
              <div>Expected: <Badge className={(expectedFromPreset==="ALLOW" || expectedFromPreset==="EFFECT_ALLOW")?"bg-green-600 text-white":"bg-red-600 text-white"}>{expectedFromPreset}</Badge></div>
              <div>Actual: {decision && <Badge className={decision==="ALLOW"?"bg-green-600 text-white":"bg-red-600 text-white"}>{decision}</Badge>}</div>
            </div>
          )}

          {/* Per-action decisions */}
          {Object.keys(decisionsByAction).length>0 && (
            <div className="text-sm">
              <div className="mb-1">Decisions</div>
              <div className="grid grid-cols-2 gap-2">
                {Object.entries(decisionsByAction).map(([a, d]) => (
                  <div key={a} className="flex items-center justify-between rounded border p-2">
                    <span className="font-mono">{a}</span>
                    <Badge className={d==="ALLOW"?"bg-green-600 text-white":"bg-red-600 text-white"}>{d || ""}</Badge>
                  </div>
                ))}
              </div>
            </div>
          )}

          {matchedPolicy && <div className="text-sm">Matched Policy (for primary action): <span className="font-mono">{matchedPolicy}</span></div>}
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
{JSON.stringify({ principal, resource, actions: actionsMulti, action, includeMeta }, null, 2)}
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

