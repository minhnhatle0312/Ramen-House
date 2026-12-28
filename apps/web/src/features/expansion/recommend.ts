import { money, normalize } from '../../services/api/client';
import type { Dish } from '../../services/api/types';
import { preference, taste } from '../../experience/MealPlan';
import { createRecipe, recipeLink } from '../ramen-customizer/recipes';

export function recommend(menu: Dish[], text: string) {
  const q = normalize(text).toLowerCase();
  const price = q
    .replace(/(\d)[.,](?=\d{3})/g, '$1')
    .match(
      /(?:duoi|toi da|ngan sach|gia|tam|khoang)?\s*(\d+)\s*(k|nghin|ngan|trieu|dong|d\b|vnd|(?=\s*$))(?![a-z])/,
    );
  const budget = price
    ? +price[1]! *
      (price[2] === 'trieu' ? 1000000 : ['k', 'nghin', 'ngan'].includes(price[2]!) ? 1000 : 1)
    : Infinity;
  const minutes = q.match(/(\d+)\s*phut/);
  const mild = /it cay|cay nhe|khong qua cay/.test(q),
    none = /khong cay|khong ot/.test(q);
  const light = /it beo|khong qua beo|thanh nhe/.test(q);
  const terms = q.split(/[^a-z0-9]+/).filter((s) => s.length > 2);
  const t = taste();
  return menu
    .flatMap((d) => {
      if (!d.available || (/ramen|\bmi\b/.test(q) && !d.broth)) return [];
      if (
        (none && d.spicy > 0) ||
        (mild && d.spicy > 1) ||
        (!none && !mild && q.includes('cay') && d.spicy === 0) ||
        (light && d.richness > 2)
      )
        return [];
      if (minutes && (!d.preparation_minutes || d.preparation_minutes > +minutes[1]!)) return [];
      const description = normalize(
        [d.name, d.description, d.public_recipe, d.broth, d.category_name].join(' '),
      );
      if (
        t?.avoid &&
        t.avoid
          .split(',')
          .map((k) => normalize(k.trim()))
          .some((k) => k && description.includes(k))
      )
        return [];
      const extras = d.options.filter(
        (o) => o.active && !o.manual_lock && Number(o.available_portions ?? 1) > 0,
      );
      const requested = ['trung', 'chashu', 'rong bien', 'nam', 'bap', 'pho mai'].filter((k) =>
        new RegExp('(?:^| )' + k + '(?: |$)').test(q),
      );
      const options = new Set<(typeof extras)[number]>();
      for (const k of requested) {
        if (q.includes('khong ' + k) || q.includes('bo ' + k)) {
          if (description.includes(k)) return [];
          continue;
        }
        if (description.includes(k) && !q.includes('them ' + k)) continue;
        const option = extras.find((o) => normalize(o.name).includes(k));
        if (!option) return [];
        options.add(option);
      }
      const subtotal = +d.price + [...options].reduce((sum, o) => sum + Number(o.price), 0);
      if (subtotal > budget || (q.includes('duoi') && subtotal === budget)) return [];
      const recipe = createRecipe(
        d,
        [...options].map((o) => o.id),
      );
      if (light) recipe.ramen.fat = 2;
      if (mild) recipe.ramen.heat = 1;
      if (none) recipe.ramen.heat = 0;
      const score =
        terms.filter((k) => description.includes(k)).length * 6 +
        preference(d, t) * 0.2 -
        (/nhanh|gap/.test(q) ? (d.preparation_minutes ?? 50) : 0);
      const label = [
        d.name,
        ...[...options].map((o) => o.name),
        money(subtotal),
        d.preparation_minutes ? d.preparation_minutes + ' phút dự kiến' : '',
      ]
        .filter(Boolean)
        .join(' · ');
      return [
        {
          dish: d,
          recipe,
          subtotal,
          extras: [...options].map((o) => o.name),
          label,
          score,
          to: d.broth ? recipeLink(recipe).slice(location.origin.length) : '/thuc-don/' + d.slug,
        },
      ];
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, 3);
}
