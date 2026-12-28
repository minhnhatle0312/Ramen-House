import { useState } from 'react';
import { Grid, Form, Pick, choices, today, type Row } from './shared';
import { money } from '../../services/api/client';

const header = 'code,quantity,unit,price,batch,expires';
function parseCsv(text: string, ingredients: Row[]) {
  const rows: string[][] = [];
  let row: string[] = [],
    field = '',
    quoted = false;
  const separator = text.split(/\r?\n/)[0]?.includes(';') ? ';' : ',';
  const input = text.replace(/^\uFEFF/, '').trim() + '\n';
  for (let i = 0; i < input.length; i++) {
    const ch = input[i]!;
    if (ch === '"') {
      if (quoted && input[i + 1] === '"') {
        field += '"';
        i++;
      } else quoted = !quoted;
    } else if (!quoted && (ch === separator || ch === '\n')) {
      row.push(field.trim());
      field = '';
      if (ch === '\n') {
        if (row.some(Boolean)) rows.push(row);
        row = [];
      }
    } else field += ch;
  }
  if (
    quoted ||
    rows.shift()?.join(',').toLowerCase() !== header ||
    !rows.length ||
    rows.length > 100
  )
    throw Error('Dùng đúng dòng tiêu đề mẫu và nhập từ 1 đến 100 dòng.');
  const seen = new Set<string>();
  return rows.map((cells, index) => {
    const [code, q = '', u = '', p = '', batch = '', expires = ''] = cells,
      ing = ingredients.find((r) => r.code === code || (r.barcode && r.barcode === code));
    const unit = u === ing?.unit ? 'base' : u,
      quantity = Number(q),
      price = Number(p);
    const key = JSON.stringify([ing?.id, batch]);
    if (
      cells.length !== 6 ||
      !ing ||
      !batch ||
      batch.length > 120 ||
      seen.has(key) ||
      !/^\d+(\.\d{1,6})?$/.test(q) ||
      !/^\d+(\.\d{1,6})?$/.test(p) ||
      quantity <= 0 ||
      quantity > 1e9 ||
      price > 1e9 ||
      !(
        unit === 'base' ||
        (unit === 'kg' && ing.unit === 'g') ||
        (unit === 'l' && ing.unit === 'ml')
      ) ||
      !/^\d{4}-\d\d-\d\d$/.test(expires) ||
      !Number.isFinite(Date.parse(expires)) ||
      new Date(expires).toISOString().slice(0, 10) !== expires ||
      expires < today()
    )
      throw Error(
        'Dòng ' +
          (index + 2) +
          ' không hợp lệ. Xem lại mã hàng, đơn vị, số lượng, giá, lô trùng và ngày hết hạn.',
      );
    seen.add(key);
    return { ingredient: ing.id, name: ing.name, quantity, unit, price, batch, expires };
  });
}
export function PurchaseImport({
  data,
  send,
}: {
  data: Row;
  send: (body: Row, url: string, after: () => void) => unknown;
}) {
  const [lines, set] = useState<Row[]>([]),
    [error, show] = useState('');
  return (
    <details>
      <summary>Nhập phiếu từ CSV</summary>
      <p>
        Tệp UTF-8 tối đa 128 KB. Cột code nhận mã nguyên liệu hoặc mã vạch. Đơn vị base là đơn vị
        kho, kg và l được quy đổi. Giá tính trên đơn vị mua.
      </p>
      <code>{header}</code>
      <a
        download="nhap-hang.csv"
        href={
          'data:text/csv;charset=utf-8,' +
          encodeURIComponent(
            '\uFEFF' +
              header +
              '\r\n' +
              [data.ingredients[0]?.code ?? 'MA', 1, 'base', 1000, 'LO-01', today(30)].join(','),
          )
        }
      >
        Tải mẫu CSV
      </a>
      <input
        aria-label="Chọn tệp nhập phiếu"
        type="file"
        accept=".csv,text/csv"
        onChange={async (e) => {
          const f = e.target.files?.[0];
          e.target.value = '';
          set([]);
          show('');
          if (!f) return;
          try {
            if (f.size > 131072) throw Error('Tệp quá lớn.');
            set(parseCsv(await f.text(), data.ingredients));
          } catch (e) {
            show((e as Error).message);
          }
        }}
      />
      {error && <p role="alert">{error}</p>}
      {!!lines.length && (
        <>
          <Grid
            rows={lines}
            cols={{
              name: 'Hàng',
              quantity: 'Số lượng',
              unit: 'Đơn vị',
              price: 'Giá',
              batch: 'Lô',
              expires: 'Hạn dùng',
            }}
          />
          <p>Tạm tính {money(Math.round(lines.reduce((n, l) => n + l.quantity * l.price, 0)))}</p>
          <Form
            label="Xác nhận tạo đơn mua"
            submit={(f) =>
              send(
                {
                  action: 'order',
                  supplier: f.supplier,
                  lines: lines.map(({ name, ...line }) => line),
                },
                '/supply',
                () => set([]),
              )
            }
          >
            <Pick n="supplier" t="Nhà cung cấp" options={choices(data.suppliers, 'name')} />
          </Form>
        </>
      )}
    </details>
  );
}
