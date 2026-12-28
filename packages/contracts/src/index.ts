export * from './ramen.js';
export * from './service.js';
export const roles = [
  'admin',
  'service',
  'kitchen',
  'manager',
  'reception',
  'waiter',
  'cashier',
  'warehouse',
] as const;
export type Role = (typeof roles)[number];
export const roleLabels: Record<Role, string> = {
  admin: 'Quản trị viên',
  service: 'Phục vụ / thu ngân',
  kitchen: 'Nhân viên bếp',
  manager: 'Quản lý',
  reception: 'Lễ tân',
  waiter: 'Phục vụ',
  cashier: 'Thu ngân',
  warehouse: 'Thủ kho',
};
export const roleHomes: Record<Role, string> = {
  admin: '/quan-tri/tong-quan',
  service: '/phuc-vu/ca',
  kitchen: '/bep',
  manager: '/quan-tri/tong-quan',
  reception: '/phuc-vu/dat-ban',
  waiter: '/phuc-vu',
  cashier: '/thu-ngan/doi-soat',
  warehouse: '/bep/kho',
};
export const permissions = [
  'training.manage',
  'facilities.manage',
  'branches.read',
  'people.manage',
  'crm.manage',
  'offers.manage',
  'refund.approve',
  'buy.manage',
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
export const menuHighlights = ['daily', 'seasonal', 'chef'] as const;
export type MenuHighlight = (typeof menuHighlights)[number];
export interface MenuEvent {
  dishId: string;
  kind: MenuHighlight;
  start: string;
  end: string;
  note: string;
}
export const diningThemes = [
  'system',
  'light',
  'dark',
  'sakura',
  'matsuri',
  'autumn',
  'winter',
  'classic',
] as const;
export type DiningTheme = (typeof diningThemes)[number];
export interface DiningAppearance {
  theme: DiningTheme;
  events: { theme: DiningTheme; start: string; end: string }[];
}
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
export const walkInMinutes = 105;
export const floorTile = { width: 116, height: 100, limit: 3000 } as const;
type FloorPoint = { x: number; y: number };
export function tablesOverlap(a: FloorPoint, b: FloorPoint) {
  return Math.abs(a.x - b.x) < floorTile.width && Math.abs(a.y - b.y) < floorTile.height;
}
