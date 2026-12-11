export const roles = ['admin', 'service', 'kitchen'] as const;
export type Role = (typeof roles)[number];
export const roleLabels: Record<Role, string> = {
  admin: 'Quản trị viên',
  service: 'Phục vụ / thu ngân',
  kitchen: 'Nhân viên bếp',
};
export const roleHomes: Record<Role, string> = {
  admin: '/quan-tri',
  service: '/phuc-vu/ca',
  kitchen: '/bep',
};
export const permissions = [
  'users.manage',
  'audit.read',
  'shift.own',
  'kitchen.read',
  'floor.manage',
  'service.write',
  'reservations.manage',
  'menu.manage',
  'inventory.manage',
  'kitchen.write',
  'payment.collect',
  'reports.read',
  'content.manage',
] as const;
export type Permission = (typeof permissions)[number];
export type Theme = 'light' | 'dark' | 'system';
export interface CurrentUser {
  id: string;
  employeeCode: string;
  loginName: string;
  displayName: string;
  role: Role;
  permissions: Permission[];
  mustChangePassword: boolean;
  theme: Theme;
  reducedMotion: boolean;
}
export interface SessionResponse {
  user: CurrentUser;
  csrfToken: string;
}
export interface StaffUser extends Omit<CurrentUser, 'permissions' | 'theme' | 'reducedMotion'> {
  status: 'active' | 'locked';
}
export interface Shift {
  id: string;
  opened_at: string;
  closed_at: string | null;
  opening_cash: string;
  counted_cash: string | null;
  variance_reason: string | null;
  status: 'open' | 'closed';
}
export interface ApiErrorBody {
  error: { code: string; message: string; requestId: string; fields?: Record<string, string[]> };
}
export const tableStates = ['empty', 'serving', 'cleaning', 'inactive'] as const;
export const portionStates = ['waiting', 'cooking', 'ready', 'served', 'cancelled'] as const;
export const reservationStates = [
  'pending',
  'confirmed',
  'arrived',
  'cancelled',
  'no_show',
] as const;
export const paymentMethods = ['cash', 'simulated_qr'] as const;
