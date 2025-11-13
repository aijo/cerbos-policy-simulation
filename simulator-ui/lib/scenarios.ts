export type Scenario = {
  name: string;
  principal: { id: string; roles: string[]; attr: Record<string, unknown> };
  resource: { id: string; kind: string; attr: Record<string, unknown> };
  action: string;
};

const KEY = "cerbos_scenarios_v1";

type Store = Record<string, Scenario>;

function read(): Store {
  if (typeof window === "undefined") return {};
  try {
    return JSON.parse(localStorage.getItem(KEY) || "{}");
  } catch {
    return {};
  }
}

function write(store: Store) {
  if (typeof window === "undefined") return;
  localStorage.setItem(KEY, JSON.stringify(store));
}

export function list(): string[] {
  return Object.keys(read()).sort();
}

export function save(s: Scenario) {
  const store = read();
  store[s.name] = s;
  write(store);
}

export function load(name: string): Scenario | null {
  return read()[name] || null;
}

export function remove(name: string) {
  const store = read();
  delete store[name];
  write(store);
}

