import type { Dish } from '../../services/api/types';

const illustrations: Record<string, string> = {
  SHOYU: 'shoyu',
  MISO: 'miso',
  SPICY: 'tantan',
  GYOZA: 'gyoza',
};
const washoku = [
  'tonkotsu',
  'shio',
  'niku-udon',
  'zaru-soba',
  'gyudon',
  'katsudon',
  'unadon',
  'tori-teriyaki',
  'sake-nigiri',
  'avocado-maki',
  'ebi-tempura',
  'karaage',
  'takoyaki',
  'edamame',
  'matcha-mochi',
  'dorayaki',
  'matcha-latte',
  'yuzu-soda',
  'sencha',
  'hojicha-latte',
].map((slug) => 'JP_' + slug.toUpperCase().replaceAll('-', '_'));
const seasonal = [
  'JP_SAKURA_EBI',
  'JP_TAI_SASHIMI',
  'JP_TAKENOKO',
  'JP_SAKURA_MOCHI',
  'JP_HIYAYAKKO',
  'JP_UNAGI_KUSHI',
  'JP_HIYASHI',
  'JP_MELON_ICE',
  'JP_YAKI_SHIITAKE',
  'JP_SANMA',
  'JP_KURI_GOHAN',
  'JP_KAKI_PURIN',
  'JP_TAMAGOYAKI',
  'JP_ZUWAI',
  'JP_SUKIYAKI',
  'JP_ZENZAI',
];
export function dishImages(dish: Dish) {
  const pos = seasonal.indexOf(dish.code);
  if (pos >= 0 && !dish.media.length)
    return [{ url: '/images/menu/season-' + pos + '.jpg', alt: dish.name }];
  const tile = washoku.indexOf(dish.code);
  if (tile >= 0 && dish.media.length < 2)
    return [
      ...dish.media,
      ...[0, 1].map((n) => ({
        url: '/images/menu/washoku-' + tile + '-' + n + '.jpg',
        alt: dish.name + (n ? ' · Cận cảnh' : ''),
      })),
    ];
  const name = illustrations[dish.code];
  if (!name || dish.media.length > 1) return dish.media;
  const alt = dish.name;
  const base = dish.media.length ? dish.media : [{ url: '/images/menu/' + name + '.jpg', alt }];
  return [
    ...base,
    { url: '/images/menu/' + name + '-detail.jpg', alt: alt + ' · Cận cảnh' },
  ].filter((m, i, a) => a.findIndex((x) => x.url === m.url) === i);
}
