import { useLocation } from 'react-router-dom';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import QRCode from 'qrcode';
import { useResource, useAction } from '../../services/api/hooks';
import { api, post, time } from '../../services/api/client';
import './work.css';
export type Row = Record<string, any>;
export const today = (days = 0) =>
  new Date(Date.now() + 25200000 + days * 86400000).toISOString().slice(0, 10);
export function useDesk(path: string) {
  const { hash: fragment, pathname } = useLocation();
  const hash =
    path === '/customers' && ['/uu-dai', '/khach-hang/voucher'].includes(pathname)
      ? '#voucher'
      : fragment;
  const resource = useResource<Row>(path),
    a = useAction(),
    [result, set] = useState<Row>({}),
    last = useRef({ input: '', key: '' });
  const ready = !!resource.data;
  useEffect(() => {
    if (hash && ready) {
      const el = document.getElementById(hash.slice(1));
      if (el instanceof HTMLDetailsElement) el.open = true;
      el?.scrollIntoView();
    }
  }, [hash, ready]);
  function send(body: Row, url = path.split('?')[0]!, after?: (r: Row) => void) {
    return a.run(async () => {
      const input = JSON.stringify([
        url,
        { ...body, password: undefined, next: undefined, otp: undefined, recovery: undefined },
      ]);
      if (last.current.input !== input) last.current = { input, key: crypto.randomUUID() };
      const r = await (url === '/customers'
        ? api<Row>(url, {
            method: 'POST',
            body: JSON.stringify(body),
            headers: { 'X-Customer-CSRF': resource.data?.csrf },
          })
        : post<Row>(url, body, last.current.key));
      last.current.input = '';
      set(r || {});
      after?.(r);
      await resource.reload();
    });
  }
  const message = a.error || resource.error || a.message;
  const status = (
    <>
      {(a.busy || resource.loading) && <p role="status">Đang cập nhật…</p>}
      {message && (
        <div className="desk-note" role={a.error || resource.error ? 'alert' : 'status'}>
          {message} {resource.error && <button onClick={resource.reload}>Tải lại</button>}
        </div>
      )}
    </>
  );
  return {
    send,
    status,
    result,
    clear: () => set({}),
    data: resource.error ? null : resource.data,
    reload: resource.reload,
    run: a.run,
  };
}
export function Form({
  label,
  children,
  submit,
  password = false,
}: {
  label: string;
  children?: ReactNode;
  submit: (d: Row) => unknown;
  password?: boolean;
}) {
  return (
    <form
      className="desk-form"
      onSubmit={(e) => {
        e.preventDefault();
        const form = e.currentTarget,
          d: Row = Object.fromEntries(new FormData(form));
        for (const f of form.elements)
          if (f instanceof HTMLInputElement && f.name) {
            if (f.type === 'number') d[f.name] = f.valueAsNumber;
            if (f.type === 'checkbox') d[f.name] = f.checked;
            if (f.type === 'password') f.value = '';
          }
        submit(d);
      }}
    >
      {children}
      {password && <Field n="password" t="Mật khẩu xác nhận" type="password" />}
      <button className="button">{label}</button>
    </form>
  );
}
export function Field({
  n,
  t,
  type = 'text',
  v,
  optional = false,
  max,
  min = 0,
  step = 1,
}: {
  n: string;
  t: string;
  type?: string;
  v?: any;
  optional?: boolean;
  max?: number;
  min?: number;
  step?: number | string;
}) {
  return (
    <label>
      {t}
      <input
        type={type}
        required={!optional}
        name={n}
        min={type === 'number' ? min : undefined}
        max={max}
        step={type === 'number' ? step : undefined}
        defaultValue={v ?? ''}
        autoComplete={type === 'password' ? 'current-password' : undefined}
      />
    </label>
  );
}
export function Pick({ n, t, options, v }: { n: string; t: string; options: Row; v?: string }) {
  return (
    <label>
      {t}
      <select name={n} defaultValue={v}>
        {Object.entries(options).map(([k, x]) => (
          <option key={k} value={k}>
            {x}
          </option>
        ))}
      </select>
    </label>
  );
}
export const choices = (rows: Row[], field = 'display_name') =>
  Object.fromEntries(rows.map((r) => [r.id, r[field]]));
const words: Record<string, string> = {
  pending: 'Chờ duyệt',
  advance: 'Thu trước',
  settlement: 'Chốt đơn',
  refund: 'Hoàn sau chốt',
  card: 'Giao dịch thẻ',
  approved: 'Đã duyệt',
  rejected: 'Từ chối',
  received: 'Đã nhận',
  ordered: 'Đã đặt',
  cancelled: 'Đã hủy',
  gift: 'Thẻ quà tặng',
  cash: 'Tiền mặt',
  simulated_qr: 'QR mô phỏng',
  earn: 'Tích',
  redeem: 'Đổi',
  reverse: 'Thu hồi',
  restore: 'Hoàn điểm',
  percent: 'Phần trăm',
  fixed: 'Số tiền',
  trio: 'Combo ba món',
  topping: 'Topping',
  birthday: 'Sinh nhật',
  new: 'Khách mới',
  return: 'Quay lại',
  all: 'Mọi thành viên',
};
function show(x: any) {
  return x == null
    ? '—'
    : typeof x === 'boolean'
      ? x
        ? 'Có'
        : 'Không'
      : Array.isArray(x)
        ? x.join(', ')
        : typeof x === 'string' && /^\d{4}-\d\d-\d\dT/.test(x)
          ? time(x)
          : (words[String(x)] ?? String(x));
}
export function Grid({
  rows,
  cols,
  action,
  title,
}: {
  rows: Row[];
  cols: Record<string, string>;
  action?: (x: Row) => ReactNode;
  title?: string;
}) {
  const keys = Object.keys(cols);
  function download(excel = false) {
    const values = [Object.values(cols), ...rows.map((x) => keys.map((k) => show(x[k])))];
    const xml =
      '<?xml version="1.0"?><?mso-application progid="Excel.Sheet"?><Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet"><Worksheet ss:Name="NhatLee"><Table>' +
      values
        .map(
          (row) =>
            '<Row>' +
            row
              .map(
                (v) =>
                  '<Cell><Data ss:Type="' +
                  (/^-?\d+(\.\d+)?$/.test(v) ? 'Number' : 'String') +
                  '">' +
                  v.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;') +
                  '</Data></Cell>',
              )
              .join('') +
            '</Row>',
        )
        .join('') +
      '</Table></Worksheet></Workbook>';
    const csv = values
      .map((r) =>
        r
          .map((v) => '"' + (/^[\s]*[=+@-]/.test(v) ? "'" : '') + v.replaceAll('"', '""') + '"')
          .join(','),
      )
      .join('\r\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(
      new Blob(['\uFEFF', excel ? xml : csv], {
        type: excel ? 'application/vnd.ms-excel' : 'text/csv;charset=utf-8',
      }),
    );
    a.download = title + (excel ? '.xml' : '.csv');
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
  if (!rows.length) return <p>Chưa có dữ liệu.</p>;
  return (
    <>
      {title && (
        <button type="button" onClick={() => download()}>
          Xuất CSV · {title}
        </button>
      )}
      {title && (
        <button type="button" onClick={() => download(true)}>
          Excel XML
        </button>
      )}
      <div className="desk-scroll">
        <table>
          <thead>
            <tr>
              {Object.values(cols).map((t) => (
                <th key={t}>{t}</th>
              ))}
              {action && <th>Thao tác</th>}
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={r.id ?? i}>
                {keys.map((k) => (
                  <td key={k}>{show(r[k])}</td>
                ))}
                {action && <td>{action(r)}</td>}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
export function QR({ url }: { url: string }) {
  const [src, set] = useState('');
  useEffect(() => {
    let live = true;
    void QRCode.toDataURL(url, { width: 260 }).then((s) => {
      if (live) set(s);
    });
    return () => {
      live = false;
    };
  }, [url]);
  return src ? <img width={220} alt="Mã QR" src={src} /> : null;
}
export function usePeriod() {
  const [period, set] = useState({ from: today(-6), to: today() });
  return {
    query: '?' + new URLSearchParams(period),
    filter: (
      <Form label="Xem kỳ" submit={(f) => set({ from: f.from, to: f.to })}>
        <Field type="date" n="from" t="Từ ngày" v={period.from} />
        <Field type="date" n="to" t="Đến ngày" v={period.to} />
      </Form>
    ),
  };
}
