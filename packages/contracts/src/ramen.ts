import { z } from 'zod';

export const noodleTypes = ['Sợi nhỏ', 'Sợi lớn', 'Mì xoăn', 'Mì thẳng', 'Mì nguyên cám'] as const;
export const firmness = ['Rất cứng', 'Cứng', 'Vừa', 'Mềm', 'Rất mềm'] as const;
export const seasoning = ['Không', 'Ít', 'Vừa', 'Nhiều'] as const;
export const quantities = ['Ít', 'Vừa', 'Nhiều'] as const;
export const portions = ['Nhỏ', 'Tiêu chuẩn', 'Lớn'] as const;
export const extraNoodles = 'Thêm mì';
export const extraBroth = 'Thêm nước dùng';
export const toppingSuggestions = [
  'Trứng lòng đào',
  'Thịt Chashu',
  'Rong biển',
  'Măng Nhật',
  'Bắp',
  'Nấm',
  'Phô mai',
  'Thịt bò',
  'Tôm',
  'Hành lá',
];
export const brothSuggestions = [
  'Shoyu',
  'Miso',
  'Shio',
  'Tonkotsu',
  'Tantan',
  'Vegetarian',
  'Black Garlic',
];
export const ramenPreferences = z
  .object({
    name: z
      .string()
      .trim()
      .max(60)
      .regex(/^[^\u0000-\u001f\u007f]*$/),
    noodle: z.enum(noodleTypes),
    firmness: z.enum(firmness),
    heat: z.int().min(0).max(5),
    salt: z.int().min(1).max(5),
    fat: z.int().min(1).max(5),
    onion: z.enum(seasoning),
    garlic: z.enum(seasoning),
    broth: z.enum(quantities),
    portion: z.enum(portions),
  })
  .strict();
export const ramenRecipe = z
  .object({
    dishId: z.uuid(),
    optionIds: z
      .array(z.uuid())
      .max(20)
      .refine((ids) => new Set(ids).size === ids.length, 'Topping bị trùng.'),
    ramen: ramenPreferences,
  })
  .strict();
export type RamenPreferences = z.infer<typeof ramenPreferences>;
export type RamenRecipe = z.infer<typeof ramenRecipe>;
export interface RamenQuote {
  basePrice: number;
  optionPrice: number;
  total: number;
  preparationMinutes: number;
  options: { id: string; name: string; price: number }[];
  dishName: string;
  ingredients: string;
  allergens: string;
}
export function ramenSummary(p: RamenPreferences) {
  return [
    p.name && '“' + p.name + '”',
    p.noodle,
    'Độ chín: ' + p.firmness,
    'Cay ' + p.heat + '/5',
    'Mặn ' + p.salt + '/5',
    'Béo ' + p.fat + '/5',
    'Hành: ' + p.onion,
    'Tỏi: ' + p.garlic,
    'Nước dùng: ' + p.broth,
    'Phần: ' + p.portion,
  ]
    .filter(Boolean)
    .join(' · ');
}

export function extraType(name: string) {
  const normalized = name.trim().toLowerCase();
  if (normalized === extraNoodles.toLowerCase()) return 'portion';
  if (normalized === extraBroth.toLowerCase()) return 'broth';
}

export function combinationError(p: RamenPreferences, names: string[]) {
  const kinds = names.map(extraType);
  if (kinds.filter((k) => k === 'portion').length !== (p.portion === 'Lớn' ? 1 : 0))
    return 'Phần lớn cần đúng một tùy chọn Thêm mì.';
  if (kinds.filter((k) => k === 'broth').length !== (p.broth === 'Nhiều' ? 1 : 0))
    return 'Nhiều nước dùng cần đúng một tùy chọn Thêm nước dùng.';
  if (p.onion === 'Không' && names.some((n) => /^(thêm )?hành( lá)?$/i.test(n.trim())))
    return 'Bạn đã chọn không hành. Hãy bỏ topping hành hoặc thay đổi khẩu vị.';
  if (p.garlic === 'Không' && names.some((n) => /^(thêm )?tỏi$/i.test(n.trim())))
    return 'Bạn đã chọn không tỏi. Hãy bỏ topping tỏi hoặc thay đổi khẩu vị.';
}
