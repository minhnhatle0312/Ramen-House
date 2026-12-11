import { randomUUID } from 'node:crypto';
import type { Sql } from '../../shared/transactions/database.js';

export async function audit(
  tx: Sql,
  actor: { id: string; displayName: string },
  action: string,
  entityType: string,
  entityId: string,
  details: object = {},
  reason?: string,
) {
  await tx.query(
    'INSERT INTO audit_log(id,actor_id,actor_name,action,entity_type,entity_id,details,reason) VALUES($1,$2,$3,$4,$5,$6,$7,$8)',
    [
      randomUUID(),
      actor.id,
      actor.displayName,
      action,
      entityType,
      entityId,
      JSON.stringify(details),
      reason ?? null,
    ],
  );
}
