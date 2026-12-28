import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';

// Vietnamese interface copy is also the fallback for untranslated labels.
const messages: Record<string, [string, string]> = {
  'Tự tạo tô ramen': ['Build your ramen', '自分好みのラーメン'],
  'Ngôn ngữ và hiển thị': ['Language and display', '言語と表示'],
  'Ngôn ngữ điều hướng': ['Navigation language', 'ナビゲーションの言語'],
  'Chữ lớn': ['Larger text', '文字を大きくする'],
  'Tương phản cao': ['High contrast', '高コントラスト'],
  'Giảm chuyển động': ['Reduce motion', '動きを減らす'],
  'Tài khoản đã bật giảm chuyển động.': [
    'Your account already reduces motion.',
    'アカウントで動きを減らす設定が有効です。',
  ],
  'Nội dung và biểu mẫu vẫn dùng tiếng Việt.': [
    'Content and forms remain in Vietnamese.',
    '本文とフォームはベトナム語で表示されます。',
  ],
  'Mặc định': ['Reset', '初期設定に戻す'],
  Xong: ['Done', '完了'],
  'Đến nội dung chính': ['Skip to main content', '本文へ移動'],
  'Điều hướng chính': ['Main navigation', 'メインメニュー'],
  Menu: ['Menu', 'メニュー'],
  Đóng: ['Close', '閉じる'],
  'Thực đơn': ['Menu', 'お品書き'],
  'Câu chuyện': ['Our story', '物語'],
  'Ghé quán': ['Visit us', 'ご案内'],
  Omakase: ['Omakase', 'お任せ'],
  'Đặt bàn': ['Book a table', 'ご予約'],
  'Bạn thích vị gì hôm nay?': ['What are you craving?', '今日はどんな味にしますか？'],
  'Để đầu bếp chọn món.': ['Leave it to the chef.', '料理人にお任せください。'],
  'Chậm lại, bên một tô mì.': ['Slow down over a bowl of ramen.', '一杯のラーメンで、ひと息。'],
  'Đường đến một tô mì ngon.': ['Find your way to our counter.', 'お店への道案内。'],
  'Chừa một chỗ cho bạn.': ['A seat at our table.', 'お席をご用意します。'],
  'Bật chuyển động nền': ['Play background animation', '背景の動きを再開'],
  'Tạm dừng chuyển động nền': ['Pause background animation', '背景の動きを一時停止'],
  'Một cuộc hẹn bên quầy mì.': [
    'Meet us at the ramen counter.',
    'ラーメンのカウンターで会いましょう。',
  ],
  'Tra cứu đặt bàn': ['Find a booking', '予約確認'],
  'Dành cho nhân viên': ['Staff sign-in', 'スタッフログイン'],
  'Nghiệp vụ nhà hàng': ['Restaurant operations', '店舗業務'],
  'Vận hành': ['Operations', '店舗業務'],
  'Tất cả mục': ['All sections', '全項目'],
  'Tổng quan': ['Overview', '概要'],
  'Ca làm việc': ['My shift', 'シフト'],
  'Sơ đồ bàn': ['Floor plan', '座席表'],
  'Ca của tôi': ['My shift', '担当業務'],
  'Lịch đặt bàn': ['Reservations', '予約一覧'],
  'Bảng điều phối bếp': ['Kitchen board', '調理状況'],
  'Món chờ bưng': ['Ready to serve', '配膳待ち'],
  'Hóa đơn': ['Receipts', '伝票'],
  'Thực đơn & công thức': ['Menu and recipes', 'メニューとレシピ'],
  'Kho nguyên liệu': ['Inventory', '食材在庫'],
  'Trạng thái & giới hạn bán': ['Availability and limits', '販売状況と上限'],
  'Bàn & thiết bị': ['Tables and devices', 'テーブルと端末'],
  'Nhân sự & quyền': ['Staff and permissions', 'スタッフと権限'],
  'Nội dung website': ['Website content', 'サイト管理'],
  'Duyệt đánh giá': ['Moderate reviews', '口コミ管理'],
  'Góp ý nội bộ': ['Staff feedback', 'スタッフの意見'],
  'Nhật ký thao tác': ['Activity log', '操作履歴'],
  'Tài khoản & giao diện': ['Account and display', 'アカウントと表示'],
  'Xem website nhà hàng': ['View restaurant site', '店舗サイトへ'],
  'Quản trị viên': ['Administrator', '管理者'],
  'Phục vụ / thu ngân': ['Service / cashier', '接客・会計'],
  'Nhân viên bếp': ['Kitchen staff', '調理スタッフ'],
  'Đăng xuất': ['Sign out', 'ログアウト'],
  'CHÀO MỪNG TRỞ LẠI': ['WELCOME BACK', 'おかえりなさい'],
  'Bắt đầu ca làm việc': ['Start your shift', '勤務を開始'],
  'Đăng nhập bằng tài khoản được quản trị viên cấp.': [
    'Sign in with your staff account.',
    '管理者から発行されたアカウントでログインしてください。',
  ],
  'Tên đăng nhập': ['Username', 'ユーザー名'],
  'Mật khẩu': ['Password', 'パスワード'],
  'Đang đăng nhập…': ['Signing in…', 'ログイン中…'],
  'Đăng nhập': ['Sign in', 'ログイン'],
  'Quên mật khẩu? Liên hệ quản trị viên nhà hàng.': [
    'Forgot your password? Contact your administrator.',
    'パスワードを忘れた場合は管理者にご連絡ください。',
  ],
  'Về trang nhà hàng': ['Restaurant home', '店舗サイトへ'],
};

export const languages = { vi: 'Tiếng Việt', en: 'English', ja: '日本語' };
export type Language = keyof typeof languages;
function dictionary(language: Language) {
  return {
    translation: Object.fromEntries(
      Object.entries(messages).map(([vi, [en, ja]]) => [
        vi,
        language === 'vi' ? vi : language === 'en' ? en : ja,
      ]),
    ),
  };
}

void i18n.use(initReactI18next).init({
  initAsync: false,
  lng: 'vi',
  fallbackLng: 'vi',
  supportedLngs: Object.keys(languages),
  resources: { vi: dictionary('vi'), en: dictionary('en'), ja: dictionary('ja') },
  keySeparator: false,
  nsSeparator: false,
  interpolation: { escapeValue: false },
});
export default i18n;
