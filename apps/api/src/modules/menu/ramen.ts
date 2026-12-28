import {
  combinationError,
  type RamenPreferences,
  type RamenQuote,
  type RamenRecipe,
} from '@nhatlee/contracts';
import type { Sql } from '../../shared/transactions/database.js';
import { AppError } from '../../shared/errors/app-error.js';
import { activeLimits, remainingLimit } from './sale-limits.js';
import { availability, resolveRecipe } from './service.js';

export function checkRamen(
  broth: unknown,
  preferences: RamenPreferences,
  options: Record<string, unknown>[],
) {
  if (typeof broth !== 'string' || !broth.trim())
    throw new AppError(409, 'INVALID_RAMEN', 'Món này không có nước dùng để tùy chỉnh.');
  const error = combinationError(
    preferences,
    options.map((o) => String(o.name)),
  );
  if (error) throw new AppError(409, 'INVALID_COMBINATION', error);
}

// Quote one bowl without reserving stock. The order transaction checks the entire batch again.
export async function quoteRamen(tx: Sql, input: RamenRecipe): Promise<RamenQuote> {
  const [dish] = await tx.query(
    'SELECT name,price,broth,preparation_minutes,public_recipe,allergens FROM dishes WHERE id=$1 AND visible AND NOT manual_lock',
    [input.dishId],
  );
  if (!dish)
    throw new AppError(409, 'DISH_UNAVAILABLE', 'Món đã ngừng bán. Hãy chọn lại nước dùng.');
  const rows = await tx.query(
    'SELECT id,name,price FROM dish_options WHERE dish_id=$1 AND id=ANY($2::uuid[]) AND active AND NOT manual_lock ORDER BY name,id',
    [input.dishId, input.optionIds],
  );
  if (rows.length !== input.optionIds.length)
    throw new AppError(409, 'OPTION_UNAVAILABLE', 'Topping không thuộc món này hoặc đã ngừng bán.');
  checkRamen(dish.broth, input.ramen, rows);
  const recipe = await resolveRecipe(tx, input.dishId, input.optionIds);
  if ((await availability(tx, recipe)) < 1)
    throw new AppError(
      409,
      'INSUFFICIENT_STOCK',
      'Không đủ nguyên liệu cho tổ hợp này. Hãy bớt topping hoặc đổi món.',
    );
  const limits = await activeLimits(tx, [input.dishId], input.optionIds);
  if (limits.some((l) => remainingLimit(l) < 1))
    throw new AppError(
      409,
      'SALE_LIMIT_EXCEEDED',
      'Món hoặc phần thêm đã hết hạn mức bán trong ca.',
    );
  const options = rows.map((o) => ({
    id: String(o.id),
    name: String(o.name),
    price: Number(o.price),
  }));
  const basePrice = Number(dish.price),
    optionPrice = options.reduce((sum, o) => sum + o.price, 0);
  return {
    basePrice,
    optionPrice,
    total: basePrice + optionPrice,
    options,
    dishName: String(dish.name),
    preparationMinutes: Number(dish.preparation_minutes),
    ingredients: String(dish.public_recipe),
    allergens: String(dish.allergens),
  };
}
