const { Client } = require('pg');

async function main() {
  const client = new Client({
    connectionString: 'postgresql://biz365_user:asdfghjkl@89.117.75.191:5432/postgres'
  });
  try {
    await client.connect();
    await client.query("SET search_path TO app, public;");

    const { rows: tableRows } = await client.query(
      `SELECT table_name
       FROM information_schema.tables
       WHERE table_schema = 'app'
         AND (
           table_name ILIKE 'campaign%'
           OR table_name IN (
             'campaigns','campaign_templates','campaign_events','campaign_links','campaign_analytics','campaign_performance','campaign_assets','campaign_sequences'
           )
         )
       ORDER BY table_name;`
    );

    const tableNames = tableRows.map(r => r.table_name);
    console.log('TABLES:', tableNames.join(', '));

    for (const t of tableNames) {
      const { rows: cols } = await client.query(
        `SELECT column_name, data_type, is_nullable, column_default
         FROM information_schema.columns
         WHERE table_schema = 'app' AND table_name = $1
         ORDER BY ordinal_position;`,
        [t]
      );

      const { rows: fks } = await client.query(
        `SELECT kcu.column_name, ccu.table_name AS foreign_table_name, ccu.column_name AS foreign_column_name
         FROM information_schema.table_constraints AS tc
         JOIN information_schema.key_column_usage AS kcu
           ON tc.constraint_name = kcu.constraint_name
          AND tc.table_schema = kcu.table_schema
         JOIN information_schema.constraint_column_usage AS ccu
           ON ccu.constraint_name = tc.constraint_name
          AND ccu.table_schema = tc.table_schema
         WHERE tc.table_schema = 'app' AND tc.table_name = $1 AND tc.constraint_type = 'FOREIGN KEY'
         ORDER BY kcu.column_name;`,
        [t]
      );

      const { rows: countRows } = await client.query(`SELECT COUNT(*) FROM app."${t}";`);

      console.log(`\n=== ${t} ===`);
      console.log('cols:', cols.map(c => `${c.column_name}:${c.data_type}${c.is_nullable==='NO'?'!':''}${c.column_default?`= ${c.column_default}`:''}`).join(', '));
      console.log('fks:', fks.length ? fks.map(k => `${k.column_name}->${k.foreign_table_name}.${k.foreign_column_name}`).join(', ') : 'none');
      console.log('rows:', countRows[0]?.count ?? '0');
    }
  } catch (e) {
    console.error('Error:', e.message);
  } finally {
    await client.end();
  }
}

main();
