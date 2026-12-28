import { useState } from 'react';
import { Link } from 'react-router-dom';
import type { Dish } from '../../services/api/types';
import { createRecipe, recipeLink } from '../ramen-customizer/recipes';
import { money } from '../../services/api/client';
const color = (d: Dish) =>
  /miso/i.test(d.broth)
    ? '#bb5427'
    : /tonkotsu|trắng|heo/i.test(d.broth)
      ? '#f5d092'
      : /shio/i.test(d.broth)
        ? '#eab557'
        : '#903d14';
export function BrothLab({ dishes }: { dishes: Dish[] }) {
  const bases = dishes.filter((d) => d.broth);
  const [a, left] = useState(''),
    [b, right] = useState(''),
    [ratio, blend] = useState(50),
    [fat, setFat] = useState(3),
    [salt, season] = useState(3),
    [heat, spice] = useState(1);
  const x = bases.find((d) => d.id === a) ?? bases[0];
  const y = bases.find((d) => d.id === b && d !== x) ?? bases.find((d) => d !== x);
  if (!x || !y) return null;
  const nearest = ratio >= 50 ? x : y;
  const recipe = createRecipe(nearest);
  Object.assign(recipe.ramen, { heat, fat, salt });
  return (
    <details className="taste-lab">
      <summary>Phòng pha nước dùng · So hai tô</summary>
      <p>
        Chọn hai món để thử phối màu và vị. Khi tạo tô, quán chỉ nhận một nền nước dùng. Nền chiếm
        tỷ lệ lớn hơn được chọn trước.
      </p>
      <div className="two-columns">
        {[x, y].map((base, i) => (
          <div key={i}>
            <label>
              Nền {i ? 'B' : 'A'} · {i ? 100 - ratio : ratio}%
              <select
                value={base.id}
                onChange={(e) => (i ? right(e.target.value) : left(e.target.value))}
              >
                {bases.map((d) => (
                  <option disabled={!!i && d === x} key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </label>
            <p>
              {base.broth} · {money(base.price)} · Đậm {base.richness}/3 · Cay {base.spicy}/3
            </p>
            <small>{base.public_recipe || base.description}</small>
          </div>
        ))}
      </div>
      <div className="two-columns">
        <div
          className="broth-art"
          aria-hidden="true"
          style={{
            backgroundColor:
              'color-mix(in srgb, ' + color(x) + ' ' + ratio + '%, ' + color(y) + ')',
          }}
        >
          {Array.from({ length: 12 + fat * 7 }, (_, i) => (
            <i
              key={i}
              style={{
                top: 50 + Math.sin(i * 2.4) * Math.sqrt(i + 1) * 5.9 + '%',
                left: 50 + Math.cos(i * 2.4) * Math.sqrt(i + 1) * 5.9 + '%',
                width: 4 + (i % 6) * 2,
                animationDelay: -i * 0.18 + 's',
                background: i < heat * 6 ? '#c02712' : '#ffc14c',
              }}
            />
          ))}
        </div>
        <div>
          {[
            { name: 'Tỷ lệ nền A (%)', value: ratio, set: blend, min: 0, max: 100 },
            { name: 'Vị béo', value: fat, set: setFat, min: 1, max: 5 },
            { name: 'Vị mặn', value: salt, set: season, min: 1, max: 5 },
            { name: 'Độ cay', value: heat, set: spice, min: 0, max: 5 },
          ].map((o) => (
            <label key={o.name}>
              {o.name} · {o.value}
              <input
                type="range"
                min={o.min}
                max={o.max}
                value={o.value}
                onChange={(e) => o.set(+e.target.value)}
              />
            </label>
          ))}
          <Link className="button" to={recipeLink(recipe).slice(location.origin.length)}>
            Tạo tô với nền {nearest.name} →
          </Link>
        </div>
      </div>
    </details>
  );
}
