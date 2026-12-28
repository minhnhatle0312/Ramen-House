import { extraType, ramenRecipe, type RamenRecipe } from '@nhatlee/contracts';
import type { Dish } from '../../services/api/types';

const key = 'nhatlee.ramen.v1';
export function customizerPath(dishId: string, options: string[]) {
  const params = new URLSearchParams({ dish: dishId });
  options.forEach((id) => params.append('option', id));
  return '/tu-tao-ramen?' + params.toString();
}
export function createRecipe(dish?: Dish, ids: string[] = []): RamenRecipe {
  const extras =
    dish?.options.filter((o) => ids.includes(o.id)).map((o) => extraType(o.name)) ?? [];
  return {
    dishId: dish?.id ?? '',
    optionIds: ids,
    ramen: {
      name: '',
      noodle: 'Sợi nhỏ',
      firmness: 'Vừa',
      heat: Math.round(((dish?.spicy ?? 0) * 5) / 3),
      fat: 1 + Math.round(((dish?.richness ?? 1) * 4) / 3),
      salt: 3,
      onion: 'Vừa',
      garlic: 'Vừa',
      broth: extras.includes('broth') ? 'Nhiều' : 'Vừa',
      portion: extras.includes('portion') ? 'Lớn' : 'Tiêu chuẩn',
    },
  };
}
export function recipeLink(recipe: RamenRecipe) {
  return location.origin + '/tu-tao-ramen#ramen=' + encodeURIComponent(JSON.stringify(recipe));
}
export function readLink(text: string) {
  if (text.length > 6000) return null;
  try {
    const raw = new URLSearchParams(new URL(text, location.origin).hash.slice(1)).get('ramen');
    if (!raw) return null;
    const result = ramenRecipe.safeParse(JSON.parse(raw));
    return result.success ? result.data : null;
  } catch {
    return null;
  }
}
export function readSaved(): RamenRecipe[] {
  try {
    const rows: unknown = JSON.parse(localStorage.getItem(key) ?? '[]');
    if (!Array.isArray(rows)) return [];
    return rows.flatMap((row) => {
      const result = ramenRecipe.safeParse(row);
      return result.success ? [result.data] : [];
    });
  } catch {
    return [];
  }
}
export function storeRecipes(recipes: RamenRecipe[]) {
  localStorage.setItem(key, JSON.stringify(recipes));
}
