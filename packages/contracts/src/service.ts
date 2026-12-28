export const supportKinds = [
  'staff',
  'water',
  'chopsticks',
  'spoon',
  'tissue',
  'food',
  'checkout',
  'split',
] as const;
export type SupportKind = (typeof supportKinds)[number];
export const supportLabels: Record<SupportKind, string> = {
  staff: 'Gọi nhân viên',
  water: 'Thêm nước',
  chopsticks: 'Thêm đũa',
  spoon: 'Thêm muỗng',
  tissue: 'Khăn giấy',
  food: 'Hỗ trợ món ăn',
  checkout: 'Yêu cầu thanh toán',
  split: 'Yêu cầu chia hóa đơn',
};
export const supportStates = {
  waiting: 'Chờ nhận',
  working: 'Đang xử lý',
  done: 'Đã hoàn tất',
  closed: 'Đã đóng theo phiên',
};
export interface SupportRequest {
  id: string;
  kind: SupportKind;
  notes: string;
  status: keyof typeof supportStates;
  created_at: string;
  completed_at: string | null;
}
export const shiftList = {
  start_floor: 'Kiểm tra bàn, ghế và mã QR',
  start_supplies: 'Bổ sung nước, đũa và khăn giấy',
  start_menu: 'Xem món tạm hết và lịch đặt',
  end_orders: 'Kiểm tra yêu cầu và món chờ bưng',
  end_tables: 'Bàn giao bàn đang phục vụ',
  end_cash: 'Đối chiếu thu ngân và dọn khu vực',
} as const;
