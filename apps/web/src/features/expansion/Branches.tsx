import { Grid, Field, Pick, Form, choices, usePeriod, useDesk, today } from '../p2/shared';
import { useResource } from '../../services/api/hooks';
import type { MenuData } from '../../services/api/types';
import { apiRoot } from './Pickup';
export function Branches() {
  const p = usePeriod(),
    { data, status } = useDesk('/expansion/branches' + p.query);
  return (
    <div className="desk">
      <h1>Báo cáo theo cơ sở</h1>
      {p.filter}
      {status}
      {data && (
        <section>
          <h2>
            {data.from} – {data.to}
          </h2>
          <p>Doanh thu không gồm QR mô phỏng. Chỉ lấy số tổng hợp của cơ sở được cấu hình.</p>
          <Grid
            rows={data.rows}
            title="Chi nhánh"
            cols={{
              name: 'Cơ sở',
              guests: 'Khách',
              bills: 'Hóa đơn',
              gross: 'Trước hoàn',
              refunded: 'Đã hoàn',
              net: 'Doanh thu thuần',
              error: 'Cảnh báo',
            }}
          />
        </section>
      )}
    </div>
  );
}
export function Season() {
  const { data, status, send } = useDesk(apiRoot + '/discover'),
    menu = useResource<MenuData>('/public/menu');
  return (
    <div className="desk">
      <h1>Thực đơn theo mùa</h1>
      {status}
      <p>Chọn ngày đã qua để kết thúc. Huy hiệu được ghi nhận theo thời điểm chốt hóa đơn.</p>
      {menu.data && (
        <Form label="Lưu" submit={(f) => send(f, '/expansion/season')}>
          <Pick n="dish" t="Món" options={choices(menu.data.dishes, 'name')} />
          <Field n="label" t="Tên mùa" />
          <Field n="until" t="Đến hết" type="date" v={today(30)} />
        </Form>
      )}
      {data && (
        <Grid
          rows={data.season}
          cols={{ label: 'Mùa', until_day: 'Hết hạn' }}
          action={(r) => menu.data?.dishes.find((d) => d.id === r.dish_id)?.name}
        />
      )}
    </div>
  );
}
