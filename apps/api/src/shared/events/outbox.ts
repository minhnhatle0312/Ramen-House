import { randomUUID } from 'node:crypto';
import type { Sql } from '../transactions/database.js';
export async function emit(tx: Sql, type: string, aggregateId: string, payload: object) {
  await tx.query(
    'INSERT INTO outbox_events(id,event_type,aggregate_id,payload) VALUES($1,$2,$3,$4)',
    [randomUUID(), type, aggregateId, JSON.stringify(payload)],
  );
}
