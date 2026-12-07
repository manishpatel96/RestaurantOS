import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { prisma } from '../src/config/prisma.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REAL_DIR = path.resolve(__dirname, '../../frontend/public/dishes/real');

const HEADERS = {
  'User-Agent': 'SmartHotelQRMenu/1.0 (https://localhost:5173; menu-seed)',
};

const BAD_TITLE_RE =
  /logo|icon|map|flag|chart|diagram|symbol|badge|coat|seal|building|street|exterior|storefront|sign|menu|poster|cover|book|packet|label|portrait|person|wikimedia|wiki|stamp|coin|emblem|collage/i;

const DRINK_BUCKETS = {
  'hot-coffee': ['Espresso coffee cup', 'Cappuccino coffee', 'Cafe latte cup', 'Americano black coffee'],
  'traditional-drinks': ['Chaas buttermilk Indian', 'Jaljeera drink', 'Aam panna Indian drink'],
  soda: ['Lemon soda glass', 'Masala soda Indian', 'Fresh lime soda mint'],
  'packaged-juice': ['Coconut water glass', 'Carton fruit juice', 'Bottled juice drink'],
  'protein-drink': ['Protein shake glass', 'Chocolate protein shake', 'Banana protein smoothie'],
  'seasonal-drink': ['Sugarcane juice glass', 'Thandai Indian drink', 'Sattu drink Indian'],
};

const BEVERAGE_18_SPECS = [
  { name: 'Fresh Juices', nameHi: 'ताज़ा जूस', slug: 'fresh-juices', icon: '🧃', description: 'Orange, Mango, Mosambi, Watermelon', bucket: 'juice', sortOrder: 1 },
  { name: 'Milkshakes', nameHi: 'मिल्कशेक', slug: 'milkshakes', icon: '🥤', description: 'Chocolate, Oreo, Strawberry, Vanilla', bucket: 'milkshake', sortOrder: 2 },
  { name: 'Cold Coffee', nameHi: 'कोल्ड कॉफी', slug: 'cold-coffee', icon: '🧋', description: 'Classic, Mocha, Frappe', bucket: 'cold-coffee', sortOrder: 3 },
  { name: 'Hot Coffee', nameHi: 'हॉट कॉफी', slug: 'hot-coffee', icon: '☕', description: 'Espresso, Cappuccino, Latte, Americano', bucket: 'hot-coffee', sortOrder: 4 },
  { name: 'Tea & Chai', nameHi: 'चाय', slug: 'tea-chai', icon: '🫖', description: 'Masala Tea, Ginger Tea, Green Tea', bucket: 'tea', sortOrder: 5 },
  { name: 'Iced Tea', nameHi: 'आइस्ड टी', slug: 'iced-tea', icon: '🧊', description: 'Lemon, Peach, Mint', bucket: 'iced-tea', sortOrder: 6 },
  { name: 'Mocktails', nameHi: 'मॉकटेल', slug: 'mocktails', icon: '🍸', description: 'Virgin Mojito, Blue Lagoon, Fruit Punch', bucket: 'mojito', sortOrder: 7 },
  { name: 'Smoothies', nameHi: 'स्मूदी', slug: 'smoothies', icon: '🍓', description: 'Banana, Berry, Mango, Tropical', bucket: 'smoothie', sortOrder: 8 },
  { name: 'Soft Drinks', nameHi: 'सॉफ्ट ड्रिंक्स', slug: 'soft-drinks', icon: '🫧', description: 'Cola, Sprite, Fanta, Limca', bucket: 'soft-drink', sortOrder: 9 },
  { name: 'Lassi', nameHi: 'लस्सी', slug: 'lassi', icon: '🥛', description: 'Sweet, Salted, Mango Lassi', bucket: 'lassi', sortOrder: 10 },
  { name: 'Traditional Drinks', nameHi: 'पारंपरिक पेय', slug: 'traditional-drinks', icon: '🏺', description: 'Chaas, Jaljeera, Aam Panna', bucket: 'traditional-drinks', sortOrder: 11 },
  { name: 'Soda', nameHi: 'सोडा', slug: 'soda', icon: '🍋', description: 'Lemon Soda, Masala Soda', bucket: 'soda', sortOrder: 12 },
  { name: 'Energy & Sports Drinks', nameHi: 'एनर्जी ड्रिंक्स', slug: 'energy-sports-drinks', icon: '⚡', description: 'Energy Drinks, Sports Drinks', bucket: 'energy', sortOrder: 13 },
  { name: 'Hot Beverages', nameHi: 'हॉट बेवरेज', slug: 'hot-beverages', icon: '🍵', description: 'Hot Chocolate, Turmeric Milk', bucket: 'hot-bev', sortOrder: 14 },
  { name: 'Packaged Water', nameHi: 'पैकेज्ड वाटर', slug: 'packaged-water', icon: '💧', description: 'Mineral Water, Sparkling Water', bucket: 'water', sortOrder: 15 },
  { name: 'Packaged Juices', nameHi: 'पैकेज्ड जूस', slug: 'packaged-juices', icon: '🥥', description: 'Fruit Juice, Coconut Water', bucket: 'packaged-juice', sortOrder: 16 },
  { name: 'Protein Drinks', nameHi: 'प्रोटीन ड्रिंक्स', slug: 'protein-drinks', icon: '💪', description: 'Protein Shake, Health Drinks', bucket: 'protein-drink', sortOrder: 17 },
  { name: 'Seasonal Drinks', nameHi: 'सीज़नल ड्रिंक्स', slug: 'seasonal-drinks', icon: '🌾', description: 'Sugarcane Juice, Thandai, Sattu', bucket: 'seasonal-drink', sortOrder: 18 },
];

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function searchWikimedia(query) {
  const url =
    'https://commons.wikimedia.org/w/api.php?action=query&generator=search' +
    `&gsrsearch=${encodeURIComponent(query + ' filetype:bitmap')}` +
    '&gsrnamespace=6&gsrlimit=15&prop=imageinfo&iiprop=url|mime|size&iiurlwidth=480&format=json';

  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const res = await fetch(url, { headers: HEADERS });
      if (res.status === 429) {
        await sleep(1400 * (attempt + 1));
        continue;
      }
      if (!res.ok) return [];
      const data = await res.json();
      const pages = Object.values(data.query?.pages || {});
      const out = [];
      for (const p of pages) {
        const info = p.imageinfo?.[0];
        if (!info?.thumburl) continue;
        if (info.mime !== 'image/jpeg' && info.mime !== 'image/png') continue;
        if (BAD_TITLE_RE.test(p.title || '')) continue;
        const w = info.thumbwidth || info.width || 0;
        const h = info.thumbheight || info.height || 0;
        if (w < 200 || h < 140) continue;
        const ratio = w / h;
        if (ratio > 2.8 || ratio < 0.45) continue;
        out.push({
          url: info.thumburl,
          ext: info.mime === 'image/png' ? '.png' : '.jpg',
        });
      }
      return out;
    } catch {
      await sleep(500);
    }
  }
  return [];
}

async function downloadFile(url, destPath) {
  if (fs.existsSync(destPath) && fs.statSync(destPath).size > 2000) return true;
  for (let attempt = 0; attempt < 4; attempt++) {
    try {
      const res = await fetch(url, { headers: HEADERS });
      if (res.status === 429) {
        await sleep(1400 * (attempt + 1));
        continue;
      }
      if (!res.ok) return false;
      const buf = Buffer.from(await res.arrayBuffer());
      if (buf.length < 2000) return false;
      fs.writeFileSync(destPath, buf);
      return true;
    } catch {
      await sleep(500 * (attempt + 1));
    }
  }
  return false;
}

async function ensurePhotos() {
  fs.mkdirSync(REAL_DIR, { recursive: true });
  const map = new Map();

  // Load all existing real buckets too
  const allFiles = fs.readdirSync(REAL_DIR).filter((f) => /\.(jpg|jpeg|png)$/i.test(f));
  for (const f of allFiles) {
    const m = f.match(/^(.+?)-\d+\.(jpg|jpeg|png)$/i);
    if (!m) continue;
    const k = m[1];
    if (!map.has(k)) map.set(k, []);
    map.get(k).push(`/dishes/real/${f}`);
  }

  for (const [key, queries] of Object.entries(DRINK_BUCKETS)) {
    const existing = map.get(key) || [];
    if (existing.length >= 8) continue;

    const seen = new Set();
    const cands = [];
    for (const q of queries) {
      const res = await searchWikimedia(q);
      for (const r of res) {
        if (!seen.has(r.url)) {
          seen.add(r.url);
          cands.push(r);
        }
      }
      if (cands.length >= 12) break;
      await sleep(120);
    }

    const saved = [];
    const target = cands.slice(0, 10);
    for (let i = 0; i < target.length; i += 4) {
      const slice = target.slice(i, i + 4);
      await Promise.all(
        slice.map(async (c, offset) => {
          const idx = i + offset + 1;
          const fname = `${key}-${String(idx).padStart(2, '0')}${c.ext}`;
          if (await downloadFile(c.url, path.join(REAL_DIR, fname))) {
            saved.push(`/dishes/real/${fname}`);
          }
        })
      );
    }
    map.set(key, saved.length ? saved : ['/dishes/real/mango-lassi-01.jpg']);
    console.log(`Drink bucket [${key}]: ${saved.length} real photos`);
  }

  return map;
}

async function upsertBeverageSubs(restaurantId, bevParentId, photos) {
  // Rename old slugs cleanly if they exist
  const renameMap = [
    { oldSlug: 'coffee', newSlug: 'cold-coffee', name: 'Cold Coffee', nameHi: 'कोल्ड कॉफी', icon: '🧋', desc: 'Classic, Mocha, Frappe' },
    { oldSlug: 'tea', newSlug: 'tea-chai', name: 'Tea & Chai', nameHi: 'चाय', icon: '🫖', desc: 'Masala Tea, Ginger Tea, Green Tea' },
    { oldSlug: 'lassi-traditional-drinks', newSlug: 'lassi', name: 'Lassi', nameHi: 'लस्सी', icon: '🥛', desc: 'Sweet, Salted, Mango Lassi' },
    { oldSlug: 'water-packaged-drinks', newSlug: 'packaged-water', name: 'Packaged Water', nameHi: 'पैकेज्ड वाटर', icon: '💧', desc: 'Mineral Water, Sparkling Water' },
  ];

  for (const r of renameMap) {
    const oldCat = await prisma.menuCategory.findFirst({
      where: { restaurantId, parentId: bevParentId, slug: r.oldSlug },
    });
    if (oldCat) {
      await prisma.menuCategory.update({
        where: { id: oldCat.id },
        data: { name: r.name, nameHi: r.nameHi, slug: r.newSlug, icon: r.icon, description: r.desc },
      });
    }
  }

  const subBySlug = {};
  for (const spec of BEVERAGE_18_SPECS) {
    const img = photos.get(spec.bucket)?.[0] || '/dishes/real/mango-lassi-01.jpg';
    const existing = await prisma.menuCategory.findFirst({
      where: {
        restaurantId,
        parentId: bevParentId,
        OR: [{ slug: spec.slug }, { name: spec.name }],
      },
    });
    if (existing) {
      subBySlug[spec.slug] = await prisma.menuCategory.update({
        where: { id: existing.id },
        data: {
          name: spec.name,
          nameHi: spec.nameHi,
          slug: spec.slug,
          icon: spec.icon,
          description: spec.description,
          image: existing.image || img,
          sortOrder: spec.sortOrder,
          isActive: true,
        },
      });
    } else {
      subBySlug[spec.slug] = await prisma.menuCategory.create({
        data: {
          restaurantId,
          parentId: bevParentId,
          name: spec.name,
          nameHi: spec.nameHi,
          slug: spec.slug,
          icon: spec.icon,
          description: spec.description,
          image: img,
          sortOrder: spec.sortOrder,
          isActive: true,
        },
      });
    }
  }
  return subBySlug;
}

async function main() {
  const photos = await ensurePhotos();
  const usage = new Map();
  const nextPhoto = (key) => {
    const list = photos.get(key) || ['/dishes/real/mango-lassi-01.jpg'];
    const used = usage.get(key) || 0;
    usage.set(key, used + 1);
    return list[used % list.length];
  };

  const restaurants = await prisma.restaurant.findMany({
    include: { kitchenStations: true },
    orderBy: { id: 'asc' },
  });

  for (const rest of restaurants) {
    const stationsByCode = new Map(rest.kitchenStations.map((s) => [s.code, s.id]));
    const stBev = stationsByCode.get('BEV') || rest.kitchenStations[0]?.id;

    let bevParent = await prisma.menuCategory.findFirst({
      where: {
        restaurantId: rest.id,
        parentId: null,
        OR: [{ slug: 'beverages' }, { name: 'Beverages' }],
      },
    });
    if (!bevParent) {
      const maxOrder = await prisma.menuCategory.aggregate({
        where: { restaurantId: rest.id, parentId: null },
        _max: { sortOrder: true },
      });
      bevParent = await prisma.menuCategory.create({
        data: {
          restaurantId: rest.id,
          name: 'Beverages',
          nameHi: 'पेय पदार्थ',
          slug: 'beverages',
          icon: '🍹',
          description: 'Juices, milkshakes, coffee, tea, mocktails & coolers',
          image: '/dishes/real/mango-lassi-01.jpg',
          sortOrder: (maxOrder._max.sortOrder || 0) + 1,
          isActive: true,
        },
      });
    }

    const subs = await upsertBeverageSubs(rest.id, bevParent.id, photos);

    // Reclassify existing Spice Garden items into exact matching 18 subcategories
    await prisma.menuItem.updateMany({
      where: {
        restaurantId: rest.id,
        categoryId: bevParent.id,
        OR: [{ name: { contains: 'Nimbu' } }, { name: { contains: 'Lime Soda' } }],
      },
      data: { subcategoryId: subs['soda'].id },
    });

    await prisma.menuItem.updateMany({
      where: { restaurantId: rest.id, categoryId: bevParent.id, name: { contains: 'Cappuccino' } },
      data: { subcategoryId: subs['hot-coffee'].id },
    });

    await prisma.menuItem.updateMany({
      where: { restaurantId: rest.id, categoryId: bevParent.id, name: { contains: 'Coconut Water' } },
      data: { subcategoryId: subs['packaged-juices'].id },
    });

    await prisma.menuItem.updateMany({
      where: { restaurantId: rest.id, categoryId: bevParent.id, name: { contains: 'Protein' } },
      data: { subcategoryId: subs['protein-drinks'].id },
    });

    // Seed items for restaurant 1 (and sample drinks for other restaurants if empty)
    const drinkCatalog = [
      // 1. Fresh Juices
      { sub: 'fresh-juices', name: 'Fresh Alphonso Mango Juice', diet: 'VEGAN', price: 160, bucket: 'juice', desc: 'Pure pulpy Alphonso mango blended chilled with zero preservatives.' },
      { sub: 'fresh-juices', name: 'Sweet Mosambi Fresh Juice', diet: 'VEGAN', price: 135, bucket: 'juice', desc: 'Freshly cold-pressed sweet lime with a pinch of rock salt.' },
      // 2. Milkshakes
      { sub: 'milkshakes', name: 'Belgian Chocolate Oreo Shake', diet: 'VEG', price: 195, bucket: 'milkshake', desc: 'Thick chocolate ice cream blended with crushed Oreo cookies and whipped cream.', best: true },
      { sub: 'milkshakes', name: 'Madagascar Vanilla Bean Shake', diet: 'VEG', price: 170, bucket: 'milkshake', desc: 'Creamy classic vanilla gelato shake topped with caramel drizzle.' },
      // 3. Cold Coffee
      { sub: 'cold-coffee', name: 'Belgian Mocha Cold Frappe', diet: 'VEG', price: 185, bucket: 'cold-coffee', desc: 'Double espresso whipped with chocolate ganache, ice and cream.', pop: true },
      // 4. Hot Coffee
      { sub: 'hot-coffee', name: 'Double Shot Classic Espresso', diet: 'VEGAN', price: 115, bucket: 'hot-coffee', desc: 'Rich freshly pulled 100% Arabica double espresso with velvety crema.' },
      { sub: 'hot-coffee', name: 'Velvet Cafe Latte', diet: 'VEG', price: 165, bucket: 'hot-coffee', desc: 'Smooth espresso topped with steamed micro-foamed milk.', best: true },
      { sub: 'hot-coffee', name: 'Long Black Hot Americano', diet: 'VEGAN', price: 130, bucket: 'hot-coffee', desc: 'Crisp double-shot espresso poured over hot spring water.' },
      // 5. Tea & Chai
      { sub: 'tea-chai', name: 'Japanese Matcha & Green Tea', diet: 'VEGAN', price: 125, bucket: 'tea', desc: 'Antioxidant-rich soothing green tea steeped fresh with jasmine.' },
      // 6. Iced Tea
      { sub: 'iced-tea', name: 'Zesty Lemon Mint Iced Tea', diet: 'VEGAN', price: 135, bucket: 'iced-tea', desc: 'Chilled brewed black tea shaken with fresh lemon juice and mint.' },
      // 7. Mocktails
      { sub: 'mocktails', name: 'Electric Blue Lagoon Cooler', diet: 'VEGAN', price: 175, bucket: 'mojito', desc: 'Vibrant blue curacao citrus fizz with sprite and crushed ice.', pop: true },
      { sub: 'mocktails', name: 'Tropical Paradise Fruit Punch', diet: 'VEG', price: 185, bucket: 'mojito', desc: 'Pineapple, orange, guava and grenadine layered chilled.' },
      // 8. Smoothies
      { sub: 'smoothies', name: 'Tropical Mango Banana Smoothie', diet: 'VEGAN', price: 190, bucket: 'smoothie', desc: 'Creamy ripe banana and Alphonso mango smoothie.' },
      // 9. Soft Drinks
      { sub: 'soft-drinks', name: 'Chilled Sprite / Limca Citrus Fizz', diet: 'VEGAN', price: 65, bucket: 'soft-drink', desc: 'Ice-cold crisp lemon-lime carbonated drink.' },
      { sub: 'soft-drinks', name: 'Orange Fanta Sparkling Pop', diet: 'VEGAN', price: 65, bucket: 'soft-drink', desc: 'Bright bubbly orange citrus soft drink served with ice.' },
      // 10. Lassi
      { sub: 'lassi', name: 'Classic Sweet Punjabi Lassi', diet: 'VEG', price: 130, bucket: 'lassi', desc: 'Thick churned yogurt lassi topped with malai and pistachios.', best: true },
      { sub: 'lassi', name: 'Roasted Jeera Salted Lassi', diet: 'VEG', price: 115, bucket: 'lassi', desc: 'Light savory churned yogurt lassi tempered with cumin and mint.' },
      // 11. Traditional Drinks
      { sub: 'traditional-drinks', name: 'Masala Tadka Chaas (Buttermilk)', diet: 'VEG', price: 85, bucket: 'traditional-drinks', desc: 'Cooling spiced buttermilk with roasted cumin, ginger and coriander.', best: true },
      { sub: 'traditional-drinks', name: 'Pudina Jeera Jaljeera', diet: 'VEGAN', price: 90, bucket: 'traditional-drinks', desc: 'Tangy roasted cumin, mint, black salt and boondi digestive cooler.' },
      { sub: 'traditional-drinks', name: 'Smoky Roasted Aam Panna', diet: 'VEGAN', price: 120, bucket: 'traditional-drinks', desc: 'Sweet and tangy raw green mango cooler infused with cardamom and mint.', pop: true },
      // 12. Soda
      { sub: 'soda', name: 'Spicy Masala Banta Soda', diet: 'VEGAN', price: 95, bucket: 'soda', desc: 'Fizzy club soda mixed with chaat masala, roasted cumin and fresh lime.' },
      // 13. Energy & Sports Drinks
      { sub: 'energy-sports-drinks', name: 'Isotonic Lemon Sports Drink', diet: 'VEGAN', price: 135, bucket: 'energy', desc: 'Hydrating mineral electrolyte refresher served ice-cold.' },
      // 14. Hot Beverages
      { sub: 'hot-beverages', name: 'Saffron Badam Hot Milk', diet: 'VEG', price: 145, bucket: 'hot-bev', desc: 'Warm creamy milk simmered with Kashmiri saffron and slivered almonds.' },
      // 15. Packaged Water
      { sub: 'packaged-water', name: 'Natural Still Spring Water (500ml)', diet: 'VEGAN', price: 40, bucket: 'water', desc: 'Pure sealed packaged drinking water.' },
      // 16. Packaged Juices
      { sub: 'packaged-juices', name: 'Mixed Tropical Fruit Juice (250ml)', diet: 'VEGAN', price: 95, bucket: 'packaged-juice', desc: 'Chilled sealed tetra-pack mixed tropical fruit nectar.' },
      { sub: 'packaged-juices', name: 'Pure Packaged Coconut Water', diet: 'VEGAN', price: 110, bucket: 'packaged-juice', desc: '100% natural hydrating tender coconut water sealed chilled.' },
      // 17. Protein Drinks
      { sub: 'protein-drinks', name: 'Belgian Chocolate Whey Protein Shake', diet: 'VEG', price: 225, bucket: 'protein-drink', desc: '28g high-protein chocolate isolate blended with almond milk and cocoa.', best: true },
      { sub: 'protein-drinks', name: 'Oats & Almond Recovery Health Drink', diet: 'VEGAN', price: 205, bucket: 'protein-drink', desc: 'Plant protein, rolled oats, flaxseeds and dates blended smooth.' },
      // 18. Seasonal Drinks
      { sub: 'seasonal-drinks', name: 'Fresh Pressed Sugarcane Ginger Juice', diet: 'VEGAN', price: 110, bucket: 'seasonal-drink', desc: 'Crisp chilled cane juice pressed with lemon, ginger and mint leaves.', best: true },
      { sub: 'seasonal-drinks', name: 'Royal Kesar Badam Thandai', diet: 'VEG', price: 165, bucket: 'seasonal-drink', desc: 'Festive almond, pistachio, fennel, rose petal and saffron chilled milk.', pop: true },
      { sub: 'seasonal-drinks', name: 'Desi Roasted Sattu Masala Cooler', diet: 'VEGAN', price: 115, bucket: 'seasonal-drink', desc: 'High-protein roasted gram flour cooler with onion, mint and lemon.' },
    ];

    const existingNames = new Set(
      (
        await prisma.menuItem.findMany({
          where: { restaurantId: rest.id, categoryId: bevParent.id },
          select: { name: true },
        })
      ).map((x) => x.name.toLowerCase())
    );

    let added = 0;
    for (let i = 0; i < drinkCatalog.length; i++) {
      const d = drinkCatalog[i];
      if (existingNames.has(d.name.toLowerCase())) continue;
      existingNames.add(d.name.toLowerCase());

      const created = await prisma.menuItem.create({
        data: {
          restaurantId: rest.id,
          categoryId: bevParent.id,
          subcategoryId: subs[d.sub].id,
          code: `BEV18-${String(i + 1).padStart(2, '0')}`,
          name: d.name,
          description: d.desc,
          dietaryType: d.diet,
          spiceLevel: d.sub === 'soda' || d.sub === 'traditional-drinks' ? 'MILD' : 'NONE',
          basePrice: d.price,
          imageUrl: nextPhoto(d.bucket),
          prepTimeMins: 4 + (i % 5),
          isAvailable: true,
          isBestSeller: Boolean(d.best),
          isPopular: Boolean(d.pop),
          isNewArrival: i % 5 === 0,
          isRecommended: i % 3 === 0,
          allergens: d.diet === 'VEG' ? ['Dairy'] : [],
          dietaryTags: d.sub === 'protein-drinks' ? ['Gluten-Free', 'High-Protein'] : d.diet === 'VEGAN' ? ['Vegan', 'Gluten-Free'] : ['Gluten-Free'],
          sortOrder: 300 + i,
        },
      });
      if (stBev) {
        await prisma.menuItemStationRoute.create({
          data: { menuItemId: created.id, stationId: stBev },
        });
      }
      added++;
    }
    console.log(`[${rest.name}] Beverages subcategories: ${Object.keys(subs).length}, new drinks added: ${added}`);
  }

  await prisma.$disconnect();
}

main().catch(async (err) => {
  console.error(err);
  await prisma.$disconnect();
  process.exit(1);
});
