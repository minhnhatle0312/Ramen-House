import { randomUUID } from 'node:crypto';
import type { Sql } from '../../src/shared/transactions/database.js';
// Local sample menu. Each prepared portion is tracked independently of real inventory.
const entries = [
  [
    'tonkotsu',
    'Tonkotsu Ramen',
    '豚骨ラーメン',
    129,
    'Nước hầm xương heo sánh mượt, chashu cuộn, trứng lòng đào, hành và nori.',
    'Lúa mì, trứng, đậu nành',
    'Tonkotsu xương heo',
  ],
  [
    'shio',
    'Tori Shio Ramen',
    '鶏塩ラーメン',
    105,
    'Nước gà nêm muối thanh nhẹ, thịt gà thái mỏng, hành trắng và trứng ngâm.',
    'Lúa mì, trứng, đậu nành',
    'Shio gà',
  ],
  [
    'niku-udon',
    'Udon bò hành tây',
    '肉うどん',
    115,
    'Sợi udon bản dày, thịt bò mềm và hành tây trong nước dashi nóng.',
    'Lúa mì, đậu nành, cá',
  ],
  [
    'zaru-soba',
    'Mì lạnh Zaru Soba',
    'ざるそば',
    89,
    'Mì kiều mạch mát lạnh trên mành tre, chấm tsuyu với hành và wasabi.',
    'Kiều mạch, lúa mì, cá, đậu nành',
  ],
  [
    'gyudon',
    'Cơm bò Gyudon',
    '牛丼',
    99,
    'Bò thái mỏng rim cùng hành tây, ăn với cơm Nhật nóng và gừng hồng.',
    'Đậu nành, lúa mì',
  ],
  [
    'katsudon',
    'Cơm heo chiên Katsudon',
    'カツ丼',
    109,
    'Thịt heo tẩm vụn bánh mì chiên vàng, phủ trứng mềm trên cơm.',
    'Trứng, lúa mì, đậu nành',
  ],
  [
    'unadon',
    'Cơm lươn Unadon',
    'うな丼',
    169,
    'Lươn nướng phết sốt tare nhiều lớp, dùng cùng cơm trắng và mè.',
    'Cá, đậu nành, mè, lúa mì',
  ],
  [
    'tori-teriyaki',
    'Cơm gà Teriyaki',
    '照り焼き丼',
    95,
    'Đùi gà nướng xốt tương ngọt, rắc mè trắng và rong biển thái chỉ.',
    'Mè, đậu nành, lúa mì',
  ],
  [
    'sake-nigiri',
    'Nigiri cá hồi',
    'サーモン握り',
    89,
    'Cá hồi tươi trên cơm giấm nắm tay, dùng kèm gừng và wasabi.',
    'Cá, đậu nành, lúa mì',
  ],
  [
    'avocado-maki',
    'Maki cá hồi bơ',
    'サーモン巻き',
    119,
    'Cá hồi và bơ chín cuộn rong biển, ngoài phủ cơm giấm và mè rang.',
    'Cá, mè, đậu nành, lúa mì',
  ],
  [
    'ebi-tempura',
    'Tempura tôm',
    '海老天ぷら',
    119,
    'Tôm áo bột mỏng chiên giòn, rau củ và củ cải mài chấm tentsuyu.',
    'Giáp xác, lúa mì, trứng, cá, đậu nành',
  ],
  [
    'karaage',
    'Gà chiên Karaage',
    '唐揚げ',
    79,
    'Gà ướp gừng và tương Nhật, chiên giòn, vắt chanh ngay trước khi ăn.',
    'Đậu nành, lúa mì',
  ],
  [
    'takoyaki',
    'Bánh bạch tuộc Takoyaki',
    'たこ焼き',
    69,
    'Bánh nướng khuôn tròn nhân bạch tuộc, xốt mayonnaise và cá bào.',
    'Nhuyễn thể, cá, trứng, lúa mì, đậu nành',
  ],
  [
    'edamame',
    'Đậu nành Edamame',
    '枝豆',
    39,
    'Đậu nành non hấp chín, rắc muối hạt. Tách vỏ để thưởng thức hạt đậu.',
    'Đậu nành',
  ],
  [
    'matcha-mochi',
    'Mochi trà xanh',
    '抹茶大福',
    49,
    'Vỏ nếp mềm dẻo, nhân kem trà xanh và một lớp matcha đắng nhẹ.',
    'Sữa',
  ],
  [
    'dorayaki',
    'Dorayaki đậu đỏ',
    'どら焼き',
    45,
    'Hai lớp bánh mềm thơm mật ong ôm nhân đậu đỏ sên.',
    'Trứng, lúa mì, sữa',
  ],
  [
    'matcha-latte',
    'Matcha Latte đá',
    '抹茶ラテ',
    59,
    'Matcha đánh mịn rót trên sữa lạnh. Khuấy đều để hòa hai tầng vị.',
    'Sữa',
  ],
  [
    'yuzu-soda',
    'Soda Yuzu',
    'ゆずソーダ',
    49,
    'Yuzu thơm vỏ cam chanh, hòa cùng soda sủi bọt và đá viên.',
    'Cần xác nhận thành phần tại quầy',
  ],
  [
    'sencha',
    'Trà Sencha nóng',
    '煎茶',
    35,
    'Trà xanh ủ nóng, hương lá non, vị chát dịu và hậu ngọt.',
    'Cần xác nhận thành phần tại quầy',
  ],
  [
    'hojicha-latte',
    'Hojicha Latte đá',
    'ほうじ茶ラテ',
    59,
    'Trà rang Nhật đậm màu hổ phách, hương hạt rang quyện sữa lạnh.',
    'Sữa',
  ],
  [
    'sakura-ebi',
    'Tempura tôm sakura',
    '桜海老の天ぷら',
    89,
    'Tôm nhỏ kết thành lớp ren giòn, chấm nhẹ muối vỏ chanh.',
    'Tôm, lúa mì, trứng',
  ],
  [
    'tai-sashimi',
    'Sashimi cá tráp',
    '鯛の刺身',
    149,
    'Cá tráp thái mỏng, gắp cùng lá tía tô và một giọt ponzu.',
    'Cá, đậu nành, lúa mì',
  ],
  [
    'takenoko',
    'Cơm măng non',
    '筍ご飯',
    79,
    'Măng non ngọt giòn hấp cùng gạo Nhật và nước dashi.',
    'Cá, đậu nành, lúa mì',
  ],
  [
    'sakura-mochi',
    'Mochi hoa anh đào',
    '桜餅',
    49,
    'Nếp hồng ôm nhân đậu đỏ, thoảng vị mặn của lá anh đào.',
    'Đậu đỏ',
  ],
  [
    'hiyayakko',
    'Đậu hũ lạnh',
    '冷奴',
    55,
    'Đậu non mát mịn cùng dưa leo, gừng và hành lá.',
    'Đậu nành, lúa mì',
  ],
  [
    'unagi-kushi',
    'Xiên lươn nướng',
    'うなぎ串',
    119,
    'Lươn nướng quét tare từng lớp, rắc tiêu sansho.',
    'Cá, đậu nành, lúa mì',
  ],
  [
    'hiyashi',
    'Mì lạnh Hiyashi Chuka',
    '冷やし中華',
    99,
    'Mì lạnh trộn giấm gạo với trứng thái sợi và rau củ giòn.',
    'Lúa mì, trứng, mè, đậu nành',
  ],
  [
    'melon-ice',
    'Đá bào dưa lưới',
    'メロンかき氷',
    59,
    'Đá bào mỏng như tuyết, phủ sốt dưa lưới và sữa.',
    'Sữa',
  ],
  [
    'yaki-shiitake',
    'Nấm hương nướng',
    '焼き椎茸',
    65,
    'Nấm nướng úp trên than, giữ giọt nước ngọt trong lòng mũ nấm.',
    'Đậu nành, lúa mì',
  ],
  [
    'sanma',
    'Cá thu đao nướng muối',
    '秋刀魚の塩焼き',
    129,
    'Da cá xém giòn, ăn cùng củ cải bào và chanh.',
    'Cá',
  ],
  [
    'kuri-gohan',
    'Cơm hạt dẻ',
    '栗ご飯',
    89,
    'Hạt dẻ bùi hấp cùng gạo dẻo, điểm vài hạt mè đen.',
    'Hạt dẻ, mè',
  ],
  [
    'kaki-purin',
    'Pudding hồng chín',
    '柿プリン',
    55,
    'Hồng chín xay cùng sữa, để lạnh đến khi vừa đông nhẹ.',
    'Sữa',
  ],
  [
    'tamagoyaki',
    'Trứng cuộn dashi',
    'だし巻き卵',
    59,
    'Trứng cuộn từng lớp mềm mọng nước dùng cá bào.',
    'Trứng, cá, đậu nành, lúa mì',
  ],
  [
    'zuwai',
    'Cua tuyết hấp',
    'ズワイガニ',
    219,
    'Chân cua hấp, tách thớ thịt ngọt chấm giấm gạo.',
    'Cua',
  ],
  [
    'sukiyaki',
    'Lẩu bò Sukiyaki',
    'すき焼き',
    199,
    'Thịt bò thái mỏng, hành boa rô và đậu hũ trong nước tương ngọt.',
    'Đậu nành, lúa mì',
  ],
  [
    'zenzai',
    'Chè đậu đỏ Zenzai',
    'ぜんざい',
    55,
    'Đậu đỏ nấu chậm, thêm bánh nếp trắng khi còn ấm.',
    'Đậu đỏ',
  ],
] as const;
export async function insertWashoku(tx: Sql) {
  const [admin] = await tx.query(
    "SELECT id FROM users WHERE role_code='admin' ORDER BY created_at LIMIT 1",
  );
  if (!admin) throw Error('Thiếu quản trị viên');
  const names = [
    'Ramen',
    'Udon & Soba',
    'Cơm Nhật',
    'Sushi',
    'Món ăn kèm',
    'Tráng miệng',
    'Đồ uống',
    'Hải sản',
    'Lẩu Nhật',
  ];
  for (const [idx, name] of names.entries())
    await tx.query(
      'INSERT INTO categories(id,name,sort_order) VALUES($1,$2,$3) ON CONFLICT(name) DO NOTHING',
      [randomUUID(), name, idx + 3],
    );
  for (const [i, entry] of entries.entries()) {
    const [slug, name, ja, k, description, allergens, broth = ''] = entry;
    const code = 'JP_' + slug.toUpperCase().replaceAll('-', '_');
    const category =
      names[
        i >= 20
          ? [4, 7, 2, 5, 4, 7, 1, 5, 4, 7, 2, 5, 4, 7, 8, 5][i - 20]!
          : i < 2
            ? 0
            : i < 4
              ? 1
              : i < 8
                ? 2
                : i < 10
                  ? 3
                  : i < 14
                    ? 4
                    : i < 16
                      ? 5
                      : 6
      ];
    const id = randomUUID(),
      ingredient = randomUUID(),
      recipe = randomUUID();
    const created = await tx.query(
      `INSERT INTO dishes(id,category_id,code,slug,name,name_ja,description,price,broth,richness,allergens,media,portion,preparation_minutes,story,public_recipe)
 SELECT $1,id,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15 FROM categories WHERE name=$16 ON CONFLICT DO NOTHING RETURNING id`,
      [
        id,
        code,
        slug,
        name,
        ja,
        description,
        k * 1000,
        broth,
        [0, 5, 6].includes(i) ? 3 : 1,
        allergens,
        '[]',
        i >= 16 && i < 20 ? '1 ly' : '1 phần',
        i >= 20 ? 12 : i >= 14 ? 4 : i >= 8 ? 9 : 14,
        description,
        description,
        category,
      ],
    );
    if (!created.length) continue;
    await tx.query('INSERT INTO price_history(id,dish_id,amount,actor_id) VALUES($1,$2,$3,$4)', [
      randomUUID(),
      id,
      k * 1000,
      admin.id,
    ]);
    await tx.query(
      "INSERT INTO ingredients(id,code,name,unit,on_hand,warning_threshold) VALUES($1,$2,$3,'phần',24,3)",
      [ingredient, 'SET_' + code, 'Suất mẫu ' + name],
    );
    await tx.query(
      "INSERT INTO stock_movements(id,ingredient_id,kind,on_hand_delta,held_delta,source_id,actor_id,reason) VALUES($1,$2,'receipt',24,0,'local-washoku',$3,'Suất mẫu thực đơn Nhật')",
      [randomUUID(), ingredient, admin.id],
    );
    await tx.query(
      "INSERT INTO recipe_versions(id,dish_id,version,instructions,created_by) VALUES($1,$2,1,'Suất mẫu theo phần. Xác nhận công thức và dị ứng trước khi bán thực tế.', $3)",
      [recipe, id, admin.id],
    );
    await tx.query('INSERT INTO recipe_lines(recipe_id,ingredient_id,quantity) VALUES($1,$2,1)', [
      recipe,
      ingredient,
    ]);
    await tx.query('INSERT INTO kitchen_routing(dish_id,station) VALUES($1,$2)', [
      id,
      i >= 16 && i < 20
        ? 'beverage'
        : i < 4 || i === 26
          ? 'noodle'
          : [5, 10, 11, 20].includes(i)
            ? 'fry'
            : 'final',
    ]);
  }
}
