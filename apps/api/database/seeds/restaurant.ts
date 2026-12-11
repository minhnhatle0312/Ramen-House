import { randomUUID } from 'node:crypto';
import type { Database } from '../../src/shared/transactions/database.js';

export async function seedRestaurant(db: Database) {
  await db.transaction(async (tx) => {
    // Never overwrite a restaurant already configured by its owner.
    if ((await tx.query('SELECT id FROM dishes LIMIT 1')).length) return;
    const [admin] = await tx.query(
      "SELECT id FROM users WHERE role_code='admin' ORDER BY created_at LIMIT 1",
    );
    if (!admin) throw new Error('Cần tạo tài khoản quản trị trước dữ liệu quán.');
    const main = randomUUID(),
      counter = randomUUID();
    await tx.query(
      "INSERT INTO areas(id,name,sort_order) VALUES($1,'Sảnh chính',1),($2,'Quầy Omakase',2) ON CONFLICT(name) DO NOTHING",
      [main, counter],
    );
    const areas = await tx.query('SELECT id,name FROM areas');
    const mainId = areas.find((a) => a.name === 'Sảnh chính')!.id,
      counterId = areas.find((a) => a.name === 'Quầy Omakase')!.id;
    for (let n = 1; n <= 8; n++)
      await tx.query(
        'INSERT INTO dining_tables(id,area_id,code,capacity,shape,x,y) VALUES($1,$2,$3,$4,$5,$6,$7) ON CONFLICT(code) DO NOTHING',
        [
          randomUUID(),
          n <= 6 ? mainId : counterId,
          n <= 6 ? `A0${n}` : `O0${n - 6}`,
          n <= 6 ? 4 : 2,
          n <= 6 ? 'square' : 'counter',
          ((n - 1) % 3) * 150,
          Math.floor((n - 1) / 3) * 120,
        ],
      );
    const ramen = randomUUID(),
      sides = randomUUID();
    await tx.query(
      "INSERT INTO categories(id,name,sort_order) VALUES($1,'Ramen',1),($2,'Món ăn kèm',2) ON CONFLICT(name) DO NOTHING",
      [ramen, sides],
    );
    const cats = await tx.query('SELECT * FROM categories');
    const ramenId = cats.find((c) => c.name === 'Ramen')!.id,
      sideId = cats.find((c) => c.name === 'Món ăn kèm')!.id;
    const ingredientIds: Record<string, string> = {};
    for (const [code, name, unit, quantity, threshold] of [
      ['NOODLE', 'Mì tươi', 'g', 3000, 500],
      ['BROTH', 'Nước dùng', 'ml', 4000, 1000],
      ['PORK', 'Thịt chashu', 'g', 2000, 200],
      ['EGG', 'Trứng ngâm', 'cái', 20, 5],
      ['GYOZA', 'Gyoza chuẩn bị', 'cái', 60, 12],
    ] as const) {
      const id = randomUUID();
      ingredientIds[code] = id;
      await tx.query(
        'INSERT INTO ingredients(id,code,name,unit,on_hand,warning_threshold) VALUES($1,$2,$3,$4,$5,$6)',
        [id, code, name, unit, quantity, threshold],
      );
      await tx.query(
        "INSERT INTO stock_movements(id,ingredient_id,kind,on_hand_delta,held_delta,source_id,actor_id,reason) VALUES($1,$2,'receipt',$3,0,'demo-seed',$4,'Tồn mẫu khởi tạo')",
        [randomUUID(), id, quantity, admin.id],
      );
    }
    const dishes = [
      {
        code: 'SHOYU',
        slug: 'shoyu-ramen',
        name: 'Shoyu Ramen',
        ja: '醤油ラーメン',
        price: 89000,
        description: 'Nước dùng thanh vị tương Nhật, mì dai và chashu mềm.',
        broth: 'Thanh vị tương',
        spicy: 0,
        richness: 1,
        category: ramenId,
        recipe: { NOODLE: 150, BROTH: 250, PORK: 60 },
      },
      {
        code: 'MISO',
        slug: 'miso-ramen',
        name: 'Miso Ramen',
        ja: '味噌ラーメン',
        price: 109000,
        description: 'Vị miso đậm đà, hương mè rang và sợi mì bản vừa.',
        broth: 'Đậm vị miso',
        spicy: 1,
        richness: 3,
        category: ramenId,
        recipe: { NOODLE: 150, BROTH: 300, PORK: 70 },
      },
      {
        code: 'SPICY',
        slug: 'tantan-ramen',
        name: 'Tantan Ramen',
        ja: '担々麺',
        price: 119000,
        description: 'Nước dùng cay thơm, béo mè và hậu vị ấm.',
        broth: 'Cay béo mè',
        spicy: 3,
        richness: 3,
        category: ramenId,
        recipe: { NOODLE: 150, BROTH: 250, PORK: 60 },
      },
      {
        code: 'GYOZA',
        slug: 'gyoza',
        name: 'Gyoza',
        ja: '餃子',
        price: 45000,
        description: 'Sáu chiếc bánh xếp áp chảo, vỏ vàng giòn.',
        broth: '',
        spicy: 0,
        richness: 1,
        category: sideId,
        recipe: { GYOZA: 6 },
      },
    ];
    for (const d of dishes) {
      const id = randomUUID(),
        recipeId = randomUUID();
      await tx.query(
        'INSERT INTO dishes(id,category_id,code,slug,name,name_ja,description,price,broth,spicy,richness,allergens,featured) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,true)',
        [
          id,
          d.category,
          d.code,
          d.slug,
          d.name,
          d.ja,
          d.description,
          d.price,
          d.broth,
          d.spicy,
          d.richness,
          'Dữ liệu mẫu: có lúa mì, đậu nành; trao đổi với nhân viên về dị ứng.',
        ],
      );
      await tx.query('INSERT INTO price_history(id,dish_id,amount,actor_id) VALUES($1,$2,$3,$4)', [
        randomUUID(),
        id,
        d.price,
        admin.id,
      ]);
      await tx.query(
        'INSERT INTO recipe_versions(id,dish_id,version,instructions,created_by) VALUES($1,$2,1,$3,$4)',
        [recipeId, id, 'Công thức minh họa, cần nhà hàng xác nhận trước khi vận hành.', admin.id],
      );
      for (const [code, quantity] of Object.entries(d.recipe))
        await tx.query(
          'INSERT INTO recipe_lines(recipe_id,ingredient_id,quantity) VALUES($1,$2,$3)',
          [recipeId, ingredientIds[code], quantity],
        );
      if (d.code !== 'GYOZA') {
        const optionId = randomUUID(),
          optionRecipe = randomUUID();
        await tx.query(
          "INSERT INTO dish_options(id,dish_id,name,price) VALUES($1,$2,'Thêm trứng',15000)",
          [optionId, id],
        );
        await tx.query(
          'INSERT INTO recipe_versions(id,option_id,version,created_by) VALUES($1,$2,1,$3)',
          [optionRecipe, optionId, admin.id],
        );
        await tx.query(
          'INSERT INTO recipe_lines(recipe_id,ingredient_id,quantity) VALUES($1,$2,1)',
          [optionRecipe, ingredientIds.EGG],
        );
      }
    }
  });
}
