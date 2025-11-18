import 'dotenv/config';

const CERBOS_HTTP_URL =
  process.env.CERBOS_HTTP_URL ||
  (process.env.CERBOS_HTTP_PORT ? `http://localhost:${process.env.CERBOS_HTTP_PORT}` : 'http://localhost:3593');

async function main() {
  const principal = {
    id: 'user:U01',
    roles: ['CEO'],
    attr: {
      bu: 'SME',
    },
  };

  const resource = {
    id: 'company:C001',
    kind: 'company',
    attr: {
      company_id: 'C001',
      company_name: 'Tech Solutions Ltd',
      registration_number: 'REG123456',
      industry: 'Technology',
      oc_code: '2100',
      owner: {
        id: 'user:U02',
        role: 'RM',
        bu: 'SME',
        division: 'Business Banking L1',
        team_group: 'TG1',
        team: 'Northest 1',
        sub_team: 'TL 1',
        coverage_area: 'Area 1',
        manager_id: 'user:U06',
      },
      relationships: [],
    },
  };

  const payload = {
    requestId: `debug-${Date.now()}`,
    includeMeta: true,
    principal,
    resources: [
      {
        resource: {
          id: resource.id,
          kind: resource.kind,
          attr: resource.attr,
        },
        actions: ['read'],
      },
    ],
  };

  console.log('Sending payload to Cerbos:', CERBOS_HTTP_URL);

  const res = await fetch(`${CERBOS_HTTP_URL}/api/check/resources`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  } as any);

  const data = await res.json();
  console.log('Status:', res.status);
  console.log('Response:');
  console.log(JSON.stringify(data, null, 2));
}

main().catch((err) => {
  console.error('Error calling Cerbos /api/check/resources:', err);
  process.exit(1);
});

