import type { Sql } from '../../shared/transactions/database.js';
import { AppError } from '../../shared/errors/app-error.js';
import { activeLimits, remainingLimit } from './sale-limits.js';

export interface RecipeIngredient {
  ingredientId: string;
  quantity: number;
}
export interface ResolvedRecipe {
  versionIds: string[];
  ingredients: RecipeIngredient[];
}
export async function resolveRecipe(
  tx: Sql,
  dishId: string,
  optionIds: string[],
): Promise<ResolvedRecipe> {
  const versions = await tx.query(
    'SELECT id,dish_id,option_id FROM recipe_versions WHERE active AND (dish_id=$1 OR option_id=ANY($2::uuid[])) ORDER BY id',
    [dishId, optionIds],
  );
  if (
    !versions.some((v) => v.dish_id === dishId) ||
    optionIds.some((id) => !versions.some((v) => v.option_id === id))
  )
    throw new AppError(409, 'RECIPE_REQUIRED', 'Món hoặc tùy chọn chưa có công thức nội bộ.');
  const ingredients = await tx.query(
    'SELECT ingredient_id,sum(quantity) AS quantity FROM recipe_lines WHERE recipe_id=ANY($1::uuid[]) GROUP BY ingredient_id ORDER BY ingredient_id',
    [versions.map((v) => v.id)],
  );
  if (!ingredients.length)
    throw new AppError(409, 'RECIPE_REQUIRED', 'Công thức chưa có định lượng.');
  return {
    versionIds: versions.map((v) => String(v.id)),
    ingredients: ingredients.map((i) => ({
      ingredientId: String(i.ingredient_id),
      quantity: Number(i.quantity),
    })),
  };
}
export async function availability(tx: Sql, recipe: ResolvedRecipe) {
  const stock = await tx.query(
    'SELECT id,on_hand,held FROM usable_inventory WHERE id=ANY($1::uuid[])',
    [recipe.ingredients.map((i) => i.ingredientId)],
  );
  return Math.max(
    0,
    Math.min(
      ...recipe.ingredients.map((i) => {
        const found = stock.find((s) => s.id === i.ingredientId);
        return found
          ? Math.floor((Number(found.on_hand) - Number(found.held) + 0.0000001) / i.quantity)
          : 0;
      }),
    ),
  );
}
export async function catalog(db: Sql, internal = false) {
  const dishes = await db.query(
    `SELECT d.*,c.name AS category_name FROM dishes d JOIN categories c ON c.id=d.category_id ${internal ? '' : 'WHERE d.visible'} ORDER BY c.sort_order,d.name`,
  );
  for (const dish of dishes) {
    const options = await db.query(
      'SELECT id,name,price,active,manual_lock,lock_reason,expected_return_at FROM dish_options WHERE dish_id=$1 ORDER BY name',
      [dish.id],
    );
    const limits = await activeLimits(
      db,
      [String(dish.id)],
      options.map((o) => String(o.id)),
    );
    let portions = 0;
    try {
      portions = await availability(db, await resolveRecipe(db, String(dish.id), []));
    } catch (error) {
      if (!(error instanceof AppError)) throw error;
    }
    const stockPortions = portions;
    for (const limit of limits.filter((l) => l.dish_id === dish.id))
      portions = Math.min(portions, remainingLimit(limit));
    dish.stock_portions = stockPortions;
    dish.available_portions = portions;
    dish.available = dish.visible && !dish.manual_lock && portions > 0;
    for (const option of options) {
      let optionPortions = 0;
      try {
        optionPortions = await availability(
          db,
          await resolveRecipe(db, String(dish.id), [String(option.id)]),
        );
      } catch (error) {
        if (!(error instanceof AppError)) throw error;
      }
      for (const limit of limits.filter((l) => l.dish_id === dish.id || l.option_id === option.id))
        optionPortions = Math.min(optionPortions, remainingLimit(limit));
      option.enabled = option.active;
      option.active = Boolean(option.active && !option.manual_lock && optionPortions > 0);
      option.available_portions = optionPortions;
      if (!internal) {
        delete option.manual_lock;
        delete option.lock_reason;
        delete option.expected_return_at;
        delete option.available_portions;
        delete option.enabled;
      }
    }
    dish.options = options;
    if (!internal) {
      dish.limited = dish.available && portions <= 3;
      dish.sale_capped = limits.some((limit) => limit.dish_id === dish.id);
      delete dish.lock_reason;
      delete dish.expected_return_at;
      delete dish.manual_lock;
      delete dish.available_portions;
      delete dish.stock_portions;
    }
  }
  return dishes;
}
