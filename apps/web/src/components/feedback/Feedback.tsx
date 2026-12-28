import { Notice } from '@nhatlee/ui';
export function Feedback({
  error,
  message,
  loading,
}: {
  error?: string;
  message?: string;
  loading?: boolean;
}) {
  return (
    <>
      {loading && <Notice>Đang tải dữ liệu…</Notice>}
      {error && (
        <div key={error} className="feedback-error">
          <Notice error>{error}</Notice>
        </div>
      )}
      {message && (
        <Notice>
          <svg
            className="feedback-check"
            width="20"
            height="20"
            viewBox="0 0 20 20"
            aria-hidden="true"
          >
            <path fill="none" stroke="currentColor" strokeWidth="2" d="M2 10l5 5L18 4" />
          </svg>
          {message}
        </Notice>
      )}
    </>
  );
}
