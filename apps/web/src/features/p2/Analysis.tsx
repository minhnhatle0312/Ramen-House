import { money } from '../../services/api/client';
import { Field, Form, Grid, usePeriod, useDesk, today, type Row } from './shared';
export function Analysis() {
  const { query, filter } = usePeriod(),
    { data: d, status, send } = useDesk('/analysis' + query);
  if (!d) return status;
  const daily: Row[] = d.daily.map((r: Row) => {
    const net = +r.cash + +r.gift - r.refunds;
    return { ...r, net, profit: +r.missing ? null : net - r.cost - r.expense };
  });
  function stats(rows: Row[]) {
    const sum = (k: string) => rows.reduce((s, r) => s + Number(r[k]), 0);
    return {
      net: money(sum('net')),
      cost: money(sum('cost')),
      expense: money(sum('expense')),
      profit: sum('missing') ? 'Thiếu giá nhập' : money(sum('profit')),
      bills: sum('bills'),
      visits: sum('visits'),
    };
  }
  const current = daily.slice(0, d.days);
  return (
    <div className="desk">
      <h1>Phân tích kinh doanh</h1>
      {status}
      {filter}
      <button onClick={() => window.print()}>In / Lưu PDF</button>
      <section>
        <h2>So với {d.days} ngày liền trước</h2>
        <Grid
          rows={[
            { period: 'Kỳ chọn', ...stats(current) },
            { period: 'Kỳ trước', ...stats(daily.slice(d.days)) },
          ]}
          cols={{
            period: 'Kỳ',
            net: 'Doanh thu thuần',
            cost: 'Giá vốn đã biết',
            expense: 'Vận hành',
            profit: 'Lợi nhuận tạm tính',
            bills: 'Hóa đơn',
            visits: 'Lượt thành viên',
          }}
        />
        <p>
          Doanh thu gồm tiền mặt và số tiền trừ trên thẻ quà tặng sau hoàn. Giá vốn ghi theo ngày
          bếp xuất lô. Chi phí vận hành cần nhập riêng, bao gồm lương và hao hụt. Ngày thiếu giá lô
          sẽ để trống lợi nhuận.
        </p>
        <Grid
          title="Kết quả theo ngày"
          rows={current}
          cols={{
            day: 'Ngày',
            cash: 'Tiền mặt',
            gift: 'Thẻ ròng',
            refunds: 'Hoàn tiền mặt',
            net: 'Thuần',
            cost: 'Giá vốn',
            missing: 'Lượt thiếu giá',
            expense: 'Chi phí',
            profit: 'Lợi nhuận',
          }}
        />
      </section>
      <section>
        <h2 id="chi-phi">Chi phí vận hành</h2>
        <Form label="Ghi chi phí" password submit={(f) => send(f)}>
          <Field n="day" type="date" t="Ngày" v={today()} />
          <Field n="category" t="Khoản chi" />
          <Field n="amount" type="number" min={1} t="Số tiền" />
          <Field n="notes" t="Ghi chú" optional />
        </Form>
        <Grid
          title="Khoản chi"
          rows={d.expenses}
          cols={{ day: 'Ngày', category: 'Nhóm', amount: 'Chi phí', notes: 'Ghi chú' }}
        />
      </section>
      <section>
        <h2>Mức bán và giá vốn công thức</h2>
        <p>
          Giá bình quân theo tồn còn hạn, tính riêng tô cơ bản. Doanh số món gồm tùy chọn trước khi
          giảm.
        </p>
        <Grid
          title="Hiệu quả món"
          rows={d.recipes.map((r: Row) => ({
            ...r,
            margin: r.cost == null ? null : r.price - r.cost,
            ratio: r.cost != null && +r.price ? ((100 * r.cost) / r.price).toFixed(1) + '%' : null,
          }))}
          cols={{
            name: 'Món',
            portions: 'Phần bán',
            gross: 'Doanh số',
            price: 'Giá bán',
            cost: 'Vốn / phần',
            ratio: 'Tỷ lệ vốn',
            margin: 'Lãi gộp / phần',
          }}
        />
      </section>
      <section>
        <h2>Thành viên và ưu đãi</h2>
        <p>
          {+d.customers[0].members
            ? Math.round((100 * d.customers[0].returning_members) / d.customers[0].members)
            : 0}
          % khách thành viên ghé từ hai lần trong kỳ ·{' '}
          {Math.round(
            (100 * d.vouchers.reduce((n: number, r: Row) => n + Number(r.uses), 0)) /
              Math.max(
                1,
                current.reduce((n, r) => n + Number(r.visits), 0),
              ),
          )}
          % hóa đơn thành viên dùng voucher còn hiệu lực
        </p>
        <Grid
          title="Khách hàng"
          rows={d.customers}
          cols={{
            members: 'Khách',
            returning_members: 'Từ hai lượt',
            average: 'Tiền mặt bình quân / khách',
          }}
        />
        <Grid
          title="Ưu đãi"
          rows={d.vouchers}
          cols={{ code: 'Mã', uses: 'Lượt dùng', discount: 'Đã giảm' }}
        />
      </section>
      <section>
        <h2>Khu vực và giờ cao điểm</h2>
        <p>Phiên ghép nhiều khu được tính một lần theo tổ hợp khu. Tiền mặt trước hoàn.</p>
        <Grid
          title="Khu vực"
          rows={d.areas}
          cols={{ area: 'Khu', turns: 'Lượt bàn', gross: 'Tiền mặt', minutes: 'Phút mỗi phiên' }}
        />
        <Grid
          title="Giờ cao điểm"
          rows={d.hours}
          cols={{ hour: 'Giờ mở bàn', turns: 'Lượt bàn', guests: 'Khách' }}
        />
      </section>
      <section>
        <h2>Chi mua và hao hụt</h2>
        <Grid
          title="Nhà cung cấp"
          rows={d.suppliers}
          cols={{ name: 'Nhà cung cấp', purchases: 'Đã nhận trừ hàng trả' }}
        />
        <Grid
          title="Hao hụt"
          rows={d.losses}
          cols={{ name: 'Hàng', unit: 'Đơn vị', lost: 'Số lượng giảm' }}
        />
      </section>
      <section>
        <h2>Đánh giá theo số sao</h2>
        <Grid title="Đánh giá" rows={d.feedback} cols={{ rating: 'Sao', reviews: 'Số đánh giá' }} />
      </section>
      <section>
        <h2>Hoạt động nhân viên</h2>
        <Grid
          title="Phục vụ"
          rows={d.performance}
          cols={{
            display_name: 'Nhân viên',
            orders: 'Đơn',
            tables: 'Phiên bàn',
            seconds: 'Giây phản hồi TB',
            minutes: 'Phút nấu TB',
            cancelled: 'Hủy sau nhận %',
            remakes: 'Làm lại',
            completed: 'Ca xong',
            reviews: 'Số đánh giá bàn',
            rating: 'Sao TB bàn phụ trách',
            gross: 'Tiền mặt trước hoàn',
          }}
        />
        <Grid
          title="Hiệu suất"
          rows={d.staff}
          cols={{ display_name: 'Nhân viên', action: 'Thao tác', events: 'Số lần' }}
        />
      </section>
    </div>
  );
}
