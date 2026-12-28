export interface DishOption {
  id: string;
  name: string;
  price: string;
  active: boolean;
  manual_lock?: boolean;
  available_portions?: number;
}
export interface Dish {
  id: string;
  category_id: string;
  category_name: string;
  code: string;
  slug: string;
  name: string;
  name_ja: string;
  description: string;
  story: string;
  price: string;
  broth: string;
  spicy: number;
  richness: number;
  preparation_minutes?: number;
  limited?: boolean;
  sale_capped?: boolean;
  highlights?: Pick<import('@nhatlee/contracts').MenuEvent, 'kind' | 'note' | 'end'>[];
  allergens: string;
  public_recipe: string;
  featured: boolean;
  visible: boolean;
  manual_lock?: boolean;
  media: { url: string; alt: string }[];
  options: DishOption[];
  available: boolean;
  available_portions?: number;
  stock_portions?: number;
}
export interface MenuData {
  dishes: Dish[];
  categories: { id: string; name: string }[];
}
export interface RestaurantContent {
  menuEvents?: import('@nhatlee/contracts').MenuEvent[];
  appearance?: import('@nhatlee/contracts').DiningAppearance;
  name: string;
  tagline: string;
  address: string;
  phone: string;
  hours: string;
  story: string;
  videoUrl: string;
  posterUrl: string;
  mapUrl: string;
  socialUrl?: string;
  careersUrl?: string;
  policyUrl?: string;
  chefIntro?: string;
  seasonalMenu?: string;
  omakasePrice: number;
  omakaseDuration: number;
  isDemo: boolean;
}
export interface ContentData {
  content: RestaurantContent;
  areas: { id: string; name: string }[];
}
export interface DiningTable {
  seat_location: string;
  seat_photo: string;
  revision: string;
  has_orders: boolean;
  id: string;
  code: string;
  area_id: string;
  area_name: string;
  capacity: number;
  shape: string;
  x: number;
  y: number;
  rotation: number;
  status: string;
  bookable: boolean;
  mergeable: boolean;
  session_id: string | null;
  guest_count: number | null;
  opened_at: string | null;
  next_reservation: string | null;
  omakase_id: string | null;
  reservation_end: string | null;
  release_at: string | null;
  payment_since: string | null;
  help_since?: string | null;
  ready_count?: number;
}
export interface FloorData {
  asOf: string;
  areas: { id: string; name: string }[];
  tables: DiningTable[];
}
export interface DraftLine {
  ramen?: import('@nhatlee/contracts').RamenPreferences;
  dishId: string;
  quantity: number;
  optionIds: string[];
  notes: string;
  seatLabel: string;
  acceptedUnitPrice: number;
}
export interface SessionData {
  session: {
    id: string;
    guest_count: number;
    status: string;
    opened_at: string;
    notes: string;
    version: number;
  };
  tables: { id: string; code: string; detached_at: string | null }[];
  draft: { version: number; lines: DraftLine[] };
  lines: {
    id: string;
    name_snapshot: string;
    quantity: number;
    base_price: string;
    option_price: string;
    options_snapshot: DishOption[];
    batch_no: number;
    notes: string;
    tasks: { id: string; state: string; portion_index: number }[];
  }[];
}
export interface KitchenTask {
  active_station: string;
  batch_id: string;
  portion_index: number;
  target_minutes: number;
  allergens: string;
  avoid_ingredients: string | null;
  delay_reason: string | null;
  remake_count: number;
  cancellation_id: string | null;
  cancellation_reason: string | null;
  id: string;
  state: string;
  name_snapshot: string;
  options_snapshot: DishOption[];
  notes: string;
  seat_label: string;
  table_code: string;
  session_id: string;
  batch_no: number;
  submitted_at: string;
  ready_at: string | null;
  assignee_id: string | null;
  assignee_name: string | null;
}
export interface Invoice {
  id: string;
  invoice_number: string;
  total: string;
  business_date: string;
  issued_at: string;
  is_simulated: boolean;
  snapshot: {
    restaurant: RestaurantContent;
    tables: { code: string; area_name: string }[];
    lines: {
      name_snapshot: string;
      options_snapshot: DishOption[];
      base_price: string;
      option_price: string;
      billed_quantity: number;
      batch_no: number;
    }[];
    total: number;
    cashier: string;
    openedAt: string;
    guestCount: number;
    method: string;
  };
}
