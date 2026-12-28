// Shared by the staff floor and public area counts. The first unexpired
// confirmed booking determines whether a walk-in can finish before it starts.
export const nextBookingJoin = `
  LEFT JOIN LATERAL (
    SELECT r.id,r.start_at, r.end_at, r.end_at+r.cleanup_minutes*interval '1 minute' AS release_at
    FROM table_commitments r
    WHERE r.table_id=t.id
      AND r.end_at+r.cleanup_minutes*interval '1 minute'>now()
    ORDER BY r.start_at LIMIT 1
  ) booking ON true`;
