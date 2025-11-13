"use client";
import { useEffect, useMemo, useState } from "react";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";

export type TestPreset = {
  id: string;
  file: string;
  suiteName: string;
  testName: string;
  label: string;
  principal: { id: string; roles: string[]; attr: Record<string, unknown> };
  resource: { id: string; kind: string; attr: Record<string, unknown> };
  action: string;
  expected: string | null;
};

export default function TestPresets({ onSelect }: { onSelect: (p: TestPreset) => void }) {
  const [presets, setPresets] = useState<TestPreset[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string>("");

  async function loadPresets() {
    try {
      setError(null);
      setLoading(true);
      const r = await fetch("/api/test-presets", { cache: "no-store" });
      const data = await r.json();
      if (!r.ok) throw new Error(data?.error || "Failed to load presets");
      setPresets(data?.presets || []);
      if (data?.presets?.length) setSelectedId(data.presets[0].id);
    } catch (e: any) {
      setError(e?.message || "Unknown error");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { loadPresets(); }, []);

  const selected = useMemo(() => presets.find(p => p.id === selectedId) || null, [presets, selectedId]);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Cerbos test presets</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {error && <div className="text-sm text-red-600">{error}</div>}
        {loading && <div className="text-sm text-muted-foreground">Loading presets…</div>}
        {!loading && presets.length === 0 && (
          <div className="text-sm text-muted-foreground">No YAML test presets found in cerbos/tests</div>
        )}
        {presets.length > 0 && (
          <div className="grid gap-2">
            <Label>Choose a test case</Label>
            <select
              className="w-full rounded border bg-background p-2 text-sm"
              value={selectedId}
              onChange={(e) => setSelectedId(e.target.value)}
            >
              {presets.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label}
                </option>
              ))}
            </select>
            {selected && (
              <div className="text-xs text-muted-foreground">
                File: <span className="font-mono">{selected.file}</span>
                {selected.expected ? (
                  <>
                    {" "}• Expected: <span className="font-mono">{selected.expected}</span>
                  </>
                ) : null}
              </div>
            )}
          </div>
        )}
      </CardContent>
      <CardFooter className="gap-2">
        <Button variant="secondary" onClick={loadPresets} disabled={loading}>Refresh</Button>
        <Button
          onClick={() => selected && onSelect(selected)}
          disabled={!selected || loading}
        >
          Load selected
        </Button>
      </CardFooter>
    </Card>
  );
}

