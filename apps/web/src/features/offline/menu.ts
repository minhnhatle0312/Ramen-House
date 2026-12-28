import type { MenuData, Dish } from '../../services/api/types';
const key = 'nhatlee-public-menu-v1';
type SavedDish = Pick<
  Dish,
  | 'code'
  | 'slug'
  | 'name'
  | 'name_ja'
  | 'category_name'
  | 'description'
  | 'price'
  | 'allergens'
  | 'public_recipe'
> & { options: { name: string; price: string }[] };
export type Snapshot = { savedAt: number; dishes: SavedDish[] };
export function saveMenu(menu: MenuData) {
  try {
    const dishes = menu.dishes.map(
      ({
        code,
        slug,
        name,
        name_ja,
        category_name,
        description,
        price,
        allergens,
        public_recipe,
        options,
      }) => ({
        code,
        slug,
        name,
        name_ja,
        category_name,
        description,
        price,
        allergens,
        public_recipe,
        options: options.filter((o) => o.active).map(({ name, price }) => ({ name, price })),
      }),
    );
    const snapshot: Snapshot = { savedAt: Date.now(), dishes };
    localStorage.setItem(key, JSON.stringify(snapshot));
    return snapshot;
  } catch {
    return null;
  }
}
export function readMenu(): Snapshot | null {
  try {
    const value = JSON.parse(localStorage.getItem(key) ?? 'null') as Snapshot | null;
    if (
      !value ||
      !Number.isFinite(value.savedAt) ||
      !Array.isArray(value.dishes) ||
      !value.dishes.every(
        (d) => typeof d.name === 'string' && typeof d.slug === 'string' && Array.isArray(d.options),
      )
    )
      return null;
    return value;
  } catch {
    return null;
  }
}
