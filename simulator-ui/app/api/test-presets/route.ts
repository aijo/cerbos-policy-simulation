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

    return new Response(JSON.stringify({ presets }), {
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

