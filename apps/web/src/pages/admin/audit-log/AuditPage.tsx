import { useResource } from '../../../services/api/hooks';
import { time } from '../../../services/api/client';
import { Feedback } from '../../../components/feedback/Feedback';
export function AuditPage() {
  const r = useResource<{
    entries: {
      id: string;
      actor_name: string;
      action: string;
      entity_type: string;
      entity_id: string;
      reason: string | null;
      details: unknown;
      created_at: string;
    }[];
  }>('/audit');
  return (
    <>
      <div className="page-heading row between">
        <div>
          <p className="eyebrow">TRUY VẾT THAO TÁC</p>
          <h1>Nhật ký hệ thống</h1>
        </div>
        <button className="button outline" onClick={() => void r.reload()}>
          Làm mới
        </button>
      </div>
      <Feedback error={r.error} loading={r.loading} />
      <div className="card table-wrap">
        <table>
          <thead>
            <tr>
              <th>Thời gian</th>
              <th>Người thực hiện</th>
              <th>Hành động</th>
              <th>Đối tượng</th>
              <th>Lý do / chi tiết</th>
            </tr>
          </thead>
          <tbody>
            {r.data?.entries.map((e) => (
              <tr key={e.id}>
                <td>{time(e.created_at)}</td>
                <td>{e.actor_name}</td>
                <td>{e.action}</td>
                <td>
                  {e.entity_type}
                  <small className="mono">{e.entity_id}</small>
                </td>
                <td>
                  {e.reason}
                  <details>
                    <summary>Xem chi tiết</summary>
                    <pre>{JSON.stringify(e.details, null, 2)}</pre>
                  </details>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
