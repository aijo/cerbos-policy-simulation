import path from "path";
import { readdir, readFile } from "fs/promises";
import YAML from "yaml";

export const runtime = "nodejs";

const DEFAULT_TESTS_DIR = path.resolve(process.cwd(), "..", "cerbos", "tests");
const TESTS_DIR = process.env.CERBOS_TESTS_DIR || DEFAULT_TESTS_DIR;

function coerceRoles(r: unknown): string[] {
  if (Array.isArray(r)) return r.map((v) => String(v));
  if (typeof r === "string") return [r];
  return [];
}

function pickAttrs(obj: any): Record<string, unknown> {
  return obj?.attr ?? obj?.attributes ?? {};
}

export async function GET() {
  try {
    const entries = await readdir(TESTS_DIR, { withFileTypes: true });
    const files = entries
      .filter((e) => e.isFile() && /\.(ya?ml)$/i.test(e.name))
      .map((e) => path.join(TESTS_DIR, e.name));

    const presets: Array<{
      id: string;
      file: string;
      suiteName: string;
      testName: string;
      label: string;
      principal: { id: string; roles: string[]; attr: Record<string, unknown> };
      resource: { id: string; kind: string; attr: Record<string, unknown> };
      action: string;
      expected: string | null;
    }> = [];

    const principalMap = new Map<string, { id: string; roles: string[]; attr: Record<string, unknown>; files: Set<string> }>();
    const resourceMap = new Map<string, { id: string; kind: string; attr: Record<string, unknown>; files: Set<string> }>();
    const companies = new Set<string>();


    for (const file of files) {
      const content = await readFile(file, "utf8");
      const docs = YAML.parseAllDocuments(content)
        .map((d) => d.toJSON())
        .filter(Boolean) as any[];


      for (const doc of docs) {
        const suiteName = (doc && (doc.name || doc.title)) || path.basename(file);
        const principals = (doc && doc.principals) || {};
        const resources = (doc && doc.resources) || {};
        const tests = (doc && doc.tests) || [];

        // Collect reference entities from this document
        const fileName = path.basename(file);
        for (const [_, pDef] of Object.entries(principals)) {
          if (!pDef) continue;
          const pid = (pDef as any).id;
          if (!pid) continue;
          const roles = coerceRoles((pDef as any).roles);
          const attr = pickAttrs(pDef);
          const existing = principalMap.get(pid);
          if (existing) {
            const mergedRoles = Array.from(new Set([...(existing.roles || []), ...roles]));
            const mergedAttr = { ...(existing.attr || {}), ...(attr || {}) } as Record<string, unknown>;
            existing.roles = mergedRoles;
            existing.attr = mergedAttr;
            existing.files.add(fileName);
          } else {
            principalMap.set(pid, { id: pid, roles, attr, files: new Set([fileName]) });
          }
          const company = (attr as any)?.company;
          if (typeof company === "string" && company) companies.add(company);
        }
        for (const [_, rDef] of Object.entries(resources)) {
          if (!rDef) continue;
          const rid = (rDef as any).id;
          const kind = (rDef as any).kind;
          if (!rid || !kind) continue;
          const attr = pickAttrs(rDef);
          const key = `${kind}::${rid}`;
          const existing = resourceMap.get(key);
          if (existing) {
            const mergedAttr = { ...(existing.attr || {}), ...(attr || {}) } as Record<string, unknown>;
            existing.attr = mergedAttr;
            existing.files.add(fileName);
          } else {
            resourceMap.set(key, { id: rid, kind, attr, files: new Set([fileName]) });
          }
          const company = (attr as any)?.company;
          if (typeof company === "string" && company) companies.add(company);
        }


        for (const t of tests) {
          const testName = (t && (t.name || t.description)) || "";
          const expected = Array.isArray(t?.expected) ? t.expected : [];

          if (expected.length > 0) {
            for (const ex of expected) {
              const pKey = ex?.principal;
              const rKey = ex?.resource;
              const actionOutcomes = ex?.actions || {};
              const pDef = principals[pKey];
              const rDef = resources[rKey];
              if (!pDef || !rDef) continue;
              for (const [act, outcome] of Object.entries(actionOutcomes)) {
                presets.push({
                  id: `${path.basename(file)}::${testName}::${pKey}::${rKey}::${act}`,
                  file: path.basename(file),
                  suiteName,
                  testName,
                  label: `${suiteName} / ${testName} / ${pKey} -> ${rKey} [${act}]`,
                  principal: { id: pDef.id, roles: coerceRoles(pDef.roles), attr: pickAttrs(pDef) },
                  resource: { id: rDef.id, kind: rDef.kind, attr: pickAttrs(rDef) },
                  action: String(act),
                  expected: String(outcome || ""),
                });
              }
            }
          } else {
            const pList: string[] = t?.input?.principals || [];
            const rList: string[] = t?.input?.resources || [];
            const acts: string[] = t?.input?.actions || [];
            for (const pKey of pList) {
              const pDef = principals[pKey];
              if (!pDef) continue;
              for (const rKey of rList) {
                const rDef = resources[rKey];
                if (!rDef) continue;
                for (const act of acts) {
                  presets.push({
                    id: `${path.basename(file)}::${testName}::${pKey}::${rKey}::${act}`,


                    file: path.basename(file),
                    suiteName,
                    testName,
                    label: `${suiteName} / ${testName} / ${pKey} -> ${rKey} [${act}]`,
                    principal: { id: pDef.id, roles: coerceRoles(pDef.roles), attr: pickAttrs(pDef) },
                    resource: { id: rDef.id, kind: rDef.kind, attr: pickAttrs(rDef) },
                    action: String(act),
                    expected: null,
                  });
                }
              }
            }
          }
        }
      }
    }


    // Build reference summary from collected maps
    const principalsArr = Array.from(principalMap.values())
      .map((p) => ({ id: p.id, roles: p.roles, attr: p.attr, files: Array.from(p.files) }))
      .sort((a, b) => String(a.id).localeCompare(String(b.id)));

    const resourcesByKind: Record<string, Array<{ id: string; kind: string; attr: Record<string, unknown>; files: string[] }>> = {};
    for (const r of resourceMap.values()) {
      const arr = resourcesByKind[r.kind] || (resourcesByKind[r.kind] = []);
      arr.push({ id: r.id, kind: r.kind, attr: r.attr, files: Array.from(r.files) });
    }
    for (const kind of Object.keys(resourcesByKind)) {
      resourcesByKind[kind].sort((a, b) => String(a.id).localeCompare(String(b.id)));
    }

    const reference = {
      principals: principalsArr,
      resourcesByKind,
      companies: Array.from(companies).sort(),
    };

    return new Response(JSON.stringify({ presets, reference }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  } catch (e: any) {
    return new Response(
      JSON.stringify({ error: e?.message || "Failed to read test presets", dir: TESTS_DIR }),
      { status: 500 }
    );
  }
}

