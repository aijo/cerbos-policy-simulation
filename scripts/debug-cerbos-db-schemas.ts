import 'dotenv/config';
import { Pool } from 'pg';

async function main() {
  const dsn = process.env.CERBOS_DB_DSN;
  if (!dsn) {
    console.error('CERBOS_DB_DSN is not set');
    process.exit(1);
  }

  const pool = new Pool({ connectionString: dsn });

  try {
    console.log('Connecting to Cerbos DB:', dsn);

    const res = await pool.query('SELECT id, definition FROM attr_schema_defs ORDER BY id');
    console.log('attr_schema_defs rows:', res.rowCount);

    for (const row of res.rows) {
      console.log('---');
      console.log('id:', row.id);
      console.log('definition (raw):', row.definition);

      if (typeof row.definition === 'string') {
        try {
          const decoded = Buffer.from(row.definition, 'base64').toString('utf8');
          console.log('definition (decoded):', decoded);
        } catch (e) {
          console.log('definition is not valid base64/JSON:', e);
        }
      }
    }
  } finally {
    await pool.end();
  }
}

main().catch((err) => {
  console.error('Error querying Cerbos DB attr_schema_defs:', err);
  process.exit(1);
});

