import { createReadStream } from 'fs';
import path from 'path';
import { parse } from 'csv-parse';
import { pool } from '../src/db/pg';

async function run() {
  const csvPath = process.argv[2] ?? path.resolve('seed/nfc/b-stack.csv');
  const parser = createReadStream(csvPath).pipe(parse({ columns: true, trim: true }));
  let n = 0;
  for await (const r of parser) {
    const uid = r.UID || r.uid;
    const bizcode = r.BIZCODE || r.bizcode || null;
    const source = r.TARGET_URL || r.source_target_url || null;
    if (!uid) continue;
    await pool.query(
      `insert into app.nfc_tags(uid, bizcode, source_target_url, printed, batch)
       values ($1,$2,$3,true,'B-Stack')
       on conflict (uid) do nothing`,
      [uid, bizcode, source]
    );
    n++;
  }
  console.log(`Imported ${n} tags`);
  await pool.end();
}
run().catch(e => { console.error(e); process.exit(1); });
