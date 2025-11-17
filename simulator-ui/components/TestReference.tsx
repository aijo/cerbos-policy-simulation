"use client";
import { useEffect, useMemo, useState } from "react";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";

type Principal = { id: string; roles: string[]; attr: Record<string, unknown>; files?: string[] };
type Resource = { id: string; kind: string; attr: Record<string, unknown>; files?: string[] };

type Reference = {
  principals: Principal[];
  resourcesByKind: Record<string, Resource[]>;
  companies?: string[];
};

export default function TestReference({
  onPickPrincipal,
  onPickResource,
}: {
  onPickPrincipal: (p: Principal) => void;
  onPickResource: (r: Resource) => void;
}) {
  const [ref, setRef] = useState<Reference | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [q, setQ] = useState("");

  async function load() {
    try {
      setLoading(true); setError(null);
      const r = await fetch("/api/test-presets", { cache: "no-store" });
      const data = await r.json();
      if (!r.ok) throw new Error(data?.error || "Failed to load reference");
      setRef(data?.reference || { principals: [], resourcesByKind: {}, companies: [] });
    } catch (e: any) {
      setError(e?.message || "Unknown error");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(); }, []);

  const filteredPrincipals = useMemo(() => {
    if (!ref) return [] as Principal[];
    if (!q) return ref.principals;
    const s = q.toLowerCase();
    return ref.principals.filter(p => JSON.stringify(p).toLowerCase().includes(s));
  }, [ref, q]);

  const filteredResourcesByKind = useMemo(() => {
    if (!ref) return {} as Record<string, Resource[]>;
    if (!q) return ref.resourcesByKind;
    const s = q.toLowerCase();
    const out: Record<string, Resource[]> = {};
    for (const [kind, items] of Object.entries(ref.resourcesByKind)) {
      const m = items.filter(r => JSON.stringify(r).toLowerCase().includes(s));
      if (m.length) out[kind] = m;
    }
    return out;
  }, [ref, q]);

  const counts = useMemo(() => ({
    principals: ref?.principals?.length || 0,
    resources: Object.values(ref?.resourcesByKind || {}).reduce((acc, arr) => acc + arr.length, 0),
    companies: ref?.companies?.length || 0,
  }), [ref]);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Test data reference</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {error && <div className="text-sm text-red-600">{error}</div>}
        {loading && <div className="text-sm text-muted-foreground">Loading…</div>}

        <div className="grid md:grid-cols-4 gap-3">
          <div className="md:col-span-3">
            <Input placeholder="Search principals, resources, companies…" value={q} onChange={(e)=>setQ(e.target.value)} />
          </div>
          <div className="text-xs grid grid-cols-3 gap-2 md:text-right">
            <div>Principals: <span className="font-mono">{counts.principals}</span></div>
            <div>Resources: <span className="font-mono">{counts.resources}</span></div>
            <div>Companies: <span className="font-mono">{counts.companies}</span></div>
          </div>
        </div>

        {/* Companies */}
        {ref?.companies && ref.companies.length > 0 && (
          <div>
            <Label>Companies</Label>
            <div className="mt-2 max-h-40 overflow-auto rounded border p-2 text-xs grid gap-1">
              {(ref.companies || []).filter(c => c.toLowerCase().includes(q.toLowerCase())).map((c) => (
                <div key={c} className="flex items-center justify-between">
                  <span className="font-mono">{c}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Reference columns */}
        <div className="grid md:grid-cols-2 gap-4">
          {/* Left: Principals */}
          <div>
            <Label>Principals ({filteredPrincipals?.length || 0})</Label>
            <div className="mt-2 h-80 overflow-auto rounded border p-2 text-xs grid gap-2">
              {filteredPrincipals.map((p) => (
                <div key={p.id} className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-mono">{p.id}</div>
                    {p.roles && p.roles.length > 0 && (
                      <div className="text-muted-foreground">roles: {p.roles.join(", ")}</div>
                    )}
                    {p.attr && Object.keys(p.attr).length > 0 && (
                      <pre className="mt-1 bg-muted rounded p-2 whitespace-pre-wrap">{JSON.stringify(p.attr, null, 2)}</pre>
                    )}
                  </div>
                  <div className="shrink-0">
                    <Button size="sm" onClick={() => onPickPrincipal(p)}>Use</Button>
                  </div>
                </div>
              ))}
              {filteredPrincipals.length === 0 && (
                <div className="text-muted-foreground">No principals found</div>
              )}
            </div>
          </div>

          {/* Right: Resources by kind */}
          <div>
            <Label>Resources</Label>
            <div className="mt-2 h-80 overflow-auto rounded border p-2 text-xs grid gap-3">
              {Object.keys(filteredResourcesByKind || {}).length > 0 ? (
                Object.entries(filteredResourcesByKind).map(([kind, items]) => (
                  <div key={kind} className="rounded border p-2">
                    <div className="text-sm font-medium mb-2">{kind} ({items.length})</div>
                    <div className="grid gap-2">
                      {items.map((r) => (
                        <div key={`${kind}:${r.id}`} className="flex items-start justify-between gap-2">
                          <div>
                            <div className="font-mono">{r.id}</div>
                            {r.attr && Object.keys(r.attr).length > 0 && (
                              <pre className="mt-1 bg-muted rounded p-2 whitespace-pre-wrap">{JSON.stringify(r.attr, null, 2)}</pre>
                            )}
                          </div>
                          <div className="shrink-0">
                            <Button size="sm" variant="secondary" onClick={() => onPickResource(r)}>Use</Button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ))
              ) : (
                <div className="text-xs text-muted-foreground">No resources found</div>
              )}
            </div>
          </div>
        </div>
      </CardContent>
      <CardFooter>
        <Button variant="secondary" onClick={load} disabled={loading}>Refresh</Button>
      </CardFooter>
    </Card>
  );
}

