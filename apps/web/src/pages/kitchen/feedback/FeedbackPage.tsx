import { RecipeFeedback } from '../../../features/menu-gallery/DishRatings';
import { useState } from 'react';
import { useAuth } from '../../../app/providers/auth';
import { useResource, useAction } from '../../../services/api/hooks';
import { api, post, time } from '../../../services/api/client';
import { Feedback } from '../../../components/feedback/Feedback';
export function FeedbackPage() {
  const r = useResource<{
      feedback: {
        id: string;
        display_name: string;
        body: string;
        status: string;
        response: string | null;
        created_at: string;
      }[];
    }>('/kitchen/feedback'),
    a = useAction(),
    { user } = useAuth();
  const [body, setBody] = useState('');
  return (
    <>
      <div className="page-heading">
        <p className="eyebrow">CÙNG LÀM TỐT HƠN</p>
        <h1>Góp ý từ căn bếp</h1>
      </div>
      <RecipeFeedback />
      <Feedback error={r.error || a.error} message={a.message} />
      <form
        className="card"
        onSubmit={(e) => {
          e.preventDefault();
          void a.run(async () => {
            await post('/kitchen/feedback', { body });
            setBody('');
            await r.reload();
          });
        }}
      >
        <label>
          Đề xuất cho món ăn, nguyên liệu hoặc nhịp phục vụ
          <textarea required minLength={5} value={body} onChange={(e) => setBody(e.target.value)} />
        </label>
        <button className="button" disabled={a.busy}>
          Gửi góp ý
        </button>
      </form>
      {r.data?.feedback.map((f) => (
        <article className="card" key={f.id}>
          <div className="row between">
            <h3>{f.display_name}</h3>
            <span className="badge">{f.status}</span>
          </div>
          <p>{f.body}</p>
          <small>{time(f.created_at)}</small>
          {f.response && <blockquote>{f.response}</blockquote>}
          {user?.permissions.includes('menu.manage') && (
            <button
              className="button outline"
              disabled={a.busy}
              onClick={() =>
                void a.run(async () => {
                  const response = window.prompt('Phản hồi cho góp ý:');
                  if (!response) return;
                  await api(`/kitchen/feedback/${f.id}`, {
                    method: 'PATCH',
                    body: JSON.stringify({ status: 'replied', response }),
                  });
                  await r.reload();
                })
              }
            >
              Phản hồi
            </button>
          )}
        </article>
      ))}
    </>
  );
}
