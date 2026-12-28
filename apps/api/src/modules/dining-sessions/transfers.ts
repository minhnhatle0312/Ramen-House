import { randomUUID } from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';
import type { Database, Sql } from '../../shared/transactions/database.js';
import { idempotent } from '../../shared/transactions/idempotency.js';
import { idSchema, openShift, touchSession } from '../../shared/validation/common.js';
import { AppError } from '../../shared/errors/app-error.js';
import { audit } from '../audit/audit.js';
import { emit } from '../../shared/events/outbox.js';

async function checkUpcoming(
  tx: Sql,
  tableIds: string[],
  reservationIds: string[],
  minutes: number,
) {
  const conflicts = await tx.query(
    `SELECT r.id FROM table_commitments r
    WHERE r.table_id=ANY($1::uuid[])
    AND r.start_at < now()+$2*interval '1 minute' AND r.end_at+r.cleanup_minutes*interval '1 minute'>now()
    AND NOT(r.id=ANY($3::uuid[])) LIMIT 1`,
    [tableIds, minutes + 15, reservationIds],
  );
  if (conflicts.length)
    throw new AppError(
      409,
      'UPCOMING_RESERVATION',
      'Có lịch đặt sắp tới chồng lấn thời gian phục vụ dự kiến.',
    );
}

export function transferRoutes(db: Database) {
  const router = Router();
  router.post('/:id/transfer', async (req, res) => {
    const sourceId = idSchema.parse(req.params.id);
    const input = z
      .object({
        action: z.enum(['move', 'attach', 'merge']),
        targetTableId: idSchema,
        expectedVersion: z.number().int().positive(),
        targetVersion: z.number().int().positive().optional(),
        expectedRemainingMinutes: z.number().int().min(15).max(240).default(90),
        reason: z.string().trim().min(3).max(500),
      })
      .strict()
      .parse(req.body);

    const result = await idempotent(
      db,
      req.user.id,
      `session.transfer:${sourceId}`,
      req.get('Idempotency-Key'),
      input,
      async (tx) => {
        await openShift(tx, req.user.id);
        const [targetReference] = await tx.query(
          'SELECT session_id FROM session_tables WHERE table_id=$1 AND detached_at IS NULL',
          [input.targetTableId],
        );
        const targetSessionId = targetReference ? String(targetReference.session_id) : null;
        if (input.action === 'merge' && (!targetSessionId || targetSessionId === sourceId)) {
          throw new AppError(
            409,
            'MERGE_TARGET_REQUIRED',
            'Chọn một bàn thuộc phiên phục vụ khác để ghép.',
          );
        }
        if (input.action !== 'merge' && targetSessionId) {
          throw new AppError(
            409,
            'EXPLICIT_MERGE_REQUIRED',
            'Bàn đích đang phục vụ. Hãy chọn rõ thao tác Ghép hai phiên.',
          );
        }
        const ids = [...new Set([sourceId, ...(targetSessionId ? [targetSessionId] : [])])];
        const sessions = await tx.query(
          'SELECT * FROM dining_sessions WHERE id=ANY($1::uuid[]) ORDER BY id FOR UPDATE',
          [ids],
        );
        if (
          (await tx.query('SELECT 1 FROM takeaway WHERE session_id=ANY($1::uuid[])', [ids])).length
        )
          throw new AppError(
            409,
            'TAKEAWAY_TRANSFER',
            'Đơn mang đi không chuyển hoặc ghép vào bàn ăn.',
          );
        const source = sessions.find((s) => s.id === sourceId);
        const target = sessions.find((s) => s.id === targetSessionId);
        if (!source || source.status !== 'open' || source.version !== input.expectedVersion) {
          throw new AppError(
            409,
            'VERSION_CONFLICT',
            'Phiên nguồn đã thay đổi hoặc đã kết thúc. Hãy tải lại.',
          );
        }
        if (
          targetSessionId &&
          (!target || target.status !== 'open' || target.version !== input.targetVersion)
        ) {
          throw new AppError(
            409,
            'VERSION_CONFLICT',
            'Phiên đích đã thay đổi. Hãy chọn lại bàn đích.',
          );
        }
        const assignments = await tx.query(
          'SELECT * FROM session_tables WHERE session_id=ANY($1::uuid[]) AND detached_at IS NULL ORDER BY table_id',
          [ids],
        );
        const tableIds = [
          ...new Set([...assignments.map((a) => String(a.table_id)), input.targetTableId]),
        ];
        const tables = await tx.query(
          'SELECT * FROM dining_tables WHERE id=ANY($1::uuid[]) ORDER BY id FOR UPDATE',
          [tableIds],
        );
        const destination = tables.find((t) => t.id === input.targetTableId);
        const [freshReference] = await tx.query(
          'SELECT session_id FROM session_tables WHERE table_id=$1 AND detached_at IS NULL',
          [input.targetTableId],
        );
        if (!destination || (freshReference?.session_id ?? null) !== targetSessionId) {
          throw new AppError(409, 'TABLE_CHANGED', 'Bàn đích vừa thay đổi, vui lòng chọn lại.');
        }
        if (input.action !== 'merge' && destination.status !== 'empty')
          throw new AppError(409, 'TABLE_UNAVAILABLE', 'Bàn đích phải trống.');
        if (input.action !== 'move' && tables.some((t) => !t.mergeable))
          throw new AppError(409, 'NOT_MERGEABLE', 'Có bàn không cho phép ghép.');

        const capacity =
          input.action === 'move'
            ? Number(destination.capacity)
            : tables.reduce((sum, t) => sum + Number(t.capacity), 0);
        const guests =
          Number(source.guest_count) + (input.action === 'merge' ? Number(target!.guest_count) : 0);
        if (capacity < guests)
          throw new AppError(409, 'CAPACITY', 'Sức chứa không đủ cho tổng số khách.');
        const affected = input.action === 'move' ? [input.targetTableId] : tableIds;
        await checkUpcoming(
          tx,
          affected,
          sessions
            .map((s) => s.reservation_id)
            .filter(Boolean)
            .map(String),
          input.expectedRemainingMinutes,
        );

        let resultSessionId = sourceId;
        if (input.action === 'merge') {
          resultSessionId = targetSessionId!;
          const draftRows = await tx.query(
            'SELECT * FROM order_drafts WHERE session_id=ANY($1::uuid[]) ORDER BY session_id FOR UPDATE',
            [ids],
          );
          const sourceDraft = (draftRows.find((d) => d.session_id === sourceId)?.lines ??
            []) as unknown[];
          const targetDraft = (draftRows.find((d) => d.session_id === targetSessionId)?.lines ??
            []) as unknown[];
          if (sourceDraft.length + targetDraft.length > 100)
            throw new AppError(
              409,
              'DRAFT_TOO_LARGE',
              'Hai nháp có quá nhiều dòng. Gửi hoặc điều chỉnh nháp trước khi ghép.',
            );
          if (
            (
              await tx.query(
                'SELECT 1 FROM cash_installments WHERE session_id=$1 AND invoice_id IS NULL AND returned_shift IS NULL',
                [sourceId],
              )
            ).length
          )
            throw new AppError(
              409,
              'CASH_HELD',
              'Bàn nguồn có khoản thu trước. Hoàn khoản này trước khi gộp hoặc chọn bàn này làm bàn đích.',
            );
          const sourceTables = assignments.filter((a) => a.session_id === sourceId);
          await tx.query(
            'UPDATE session_tables SET detached_at=now() WHERE session_id=$1 AND detached_at IS NULL',
            [sourceId],
          );
          for (const entry of sourceTables)
            await tx.query('INSERT INTO session_tables(id,session_id,table_id) VALUES($1,$2,$3)', [
              randomUUID(),
              targetSessionId,
              entry.table_id,
            ]);
          await tx.query('UPDATE order_batches SET session_id=$1 WHERE session_id=$2', [
            targetSessionId,
            sourceId,
          ]);
          await tx.query(
            "UPDATE service_requests SET session_id=$1 WHERE session_id=$2 AND status IN ('waiting','working')",
            [targetSessionId, sourceId],
          );
          await tx.query(
            'UPDATE order_drafts SET lines=$1,version=version+1,updated_at=now() WHERE session_id=$2',
            [JSON.stringify([...targetDraft, ...sourceDraft]), targetSessionId],
          );
          await tx.query(
            "UPDATE order_drafts SET lines='[]',version=version+1,updated_at=now() WHERE session_id=$1",
            [sourceId],
          );
          await tx.query(
            "UPDATE dining_sessions SET status='merged',merged_into_id=$1,closed_at=now() WHERE id=$2",
            [targetSessionId, sourceId],
          );
          await tx.query('UPDATE dining_sessions SET guest_count=$1 WHERE id=$2', [
            guests,
            targetSessionId,
          ]);
          await touchSession(tx, targetSessionId!);
        } else {
          if (input.action === 'move') {
            const previous = assignments
              .filter((a) => a.session_id === sourceId)
              .map((a) => a.table_id);
            await tx.query(
              'UPDATE session_tables SET detached_at=now() WHERE session_id=$1 AND detached_at IS NULL',
              [sourceId],
            );
            await tx.query("UPDATE dining_tables SET status='cleaning' WHERE id=ANY($1::uuid[])", [
              previous,
            ]);
          }
          await tx.query('INSERT INTO session_tables(id,session_id,table_id) VALUES($1,$2,$3)', [
            randomUUID(),
            sourceId,
            input.targetTableId,
          ]);
          await tx.query("UPDATE dining_tables SET status='serving' WHERE id=$1", [
            input.targetTableId,
          ]);
        }
        await touchSession(tx, sourceId);
        // Pending handovers contain a snapshot of responsibility; invalidate when sessions are combined.
        if (input.action === 'merge')
          await tx.query(
            "UPDATE shift_handovers SET status='cancelled',resolved_at=now(),response_note='Phiên đã ghép, cần lập bàn giao mới.' WHERE status='pending' AND session_ids && $1::uuid[]",
            [ids],
          );
        const transferId = randomUUID();
        await tx.query(
          'INSERT INTO session_transfers(id,source_session_id,target_session_id,action,table_snapshot,actor_id,reason) VALUES($1,$2,$3,$4,$5,$6,$7)',
          [
            transferId,
            sourceId,
            input.action === 'merge' ? targetSessionId : null,
            input.action,
            JSON.stringify(tables.map((t) => ({ id: t.id, code: t.code, capacity: t.capacity }))),
            req.user.id,
            input.reason,
          ],
        );
        await audit(
          tx,
          req.user,
          'session.' + input.action,
          'session',
          sourceId,
          { targetSessionId: resultSessionId, targetTableId: input.targetTableId },
          input.reason,
        );
        await emit(tx, 'session.transferred', resultSessionId, {
          sourceSessionId: sourceId,
          action: input.action,
        });
        return { sessionId: resultSessionId, transferId };
      },
    );
    res.json(result);
  });
  return router;
}
