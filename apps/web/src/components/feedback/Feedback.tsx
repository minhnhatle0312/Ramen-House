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
      {error && <Notice error>{error}</Notice>}
      {message && <Notice>{message}</Notice>}
    </>
  );
}
