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

const PHOTO_BUCKETS = {
  soup: ['Tomato soup bowl', 'Sweet corn soup', 'Hot and sour soup', 'Mushroom soup'],
  salad: ['Caesar salad', 'Greek salad bowl', 'Green garden salad', 'Quinoa salad bowl'],
  breads: ['Garlic naan', 'Tandoori roti', 'Lachha paratha', 'Amritsari kulcha'],
  chinese: ['Hakka noodles', 'Veg manchurian', 'Momos dumpling', 'Spring rolls', 'Fried rice'],
  pizza: ['Margherita pizza', 'Pepperoni pizza', 'Veggie pizza', 'Cheese pizza'],
  pasta: ['Penne alfredo', 'Penne arrabbiata', 'Macaroni and cheese', 'Spaghetti pasta'],
  burger: ['Veg burger', 'Chicken burger', 'Cheeseburger gourmet', 'Paneer burger'],
  sandwich: ['Club sandwich', 'Grilled cheese sandwich', 'Veg grilled sandwich', 'Chicken sandwich'],
  wraps: ['Kathi roll', 'Chicken shawarma wrap', 'Paneer wrap', 'Falafel wrap'],
  snacks: ['French fries', 'Samosa Indian', 'Cheese nachos', 'Chicken nuggets', 'Vada pav'],
  'south-indian': ['Masala dosa', 'Idli sambar', 'Medu vada', 'Uttapam'],
  breakfast: ['Kanda poha', 'Aloo paratha', 'Cheese omelette', 'Avocado toast'],
  thali: ['Indian thali', 'Veg thali meal', 'Non veg thali'],
  seafood: ['Fish curry Indian', 'Grilled prawns', 'Fish fry Indian', 'Seafood platter'],
  juice: ['Fresh orange juice', 'Watermelon juice', 'Pomegranate juice', 'Pineapple juice'],
  tea: ['Masala chai cup', 'Green tea cup', 'Herbal tea cup'],
  smoothie: ['Berry smoothie', 'Mango smoothie', 'Green smoothie'],
  'soft-drink': ['Cola glass ice', 'Ginger ale glass', 'Sparkling soda lemon'],
  'hot-bev': ['Hot chocolate mug', 'Cappuccino coffee', 'Turmeric latte'],
  energy: ['Citrus sports drink', 'Electrolyte drink', 'Coconut water glass'],
  water: ['Sparkling water glass', 'Mineral water bottle', 'Tender coconut'],
  'ice-cream': ['Chocolate ice cream scoop', 'Mango gelato', 'Vanilla sundae'],
  bakery: ['Chocolate pastry slice', 'Butter croissant', 'Red velvet cake', 'Chocolate chip cookies'],
  waffles: ['Belgian waffle berries', 'Pancakes maple syrup', 'Chocolate waffle'],
  kids: ['Mini cheese pizza', 'Chicken popcorn', 'Mac and cheese'],
  healthy: ['Buddha bowl quinoa', 'Grilled chicken salad bowl', 'Chia berry parfait'],
  'chef-spec': ['Lamb chops grilled', 'Mushroom risotto', 'Shahi tukda', 'Galouti kebab'],
  seasonal: ['Gajar ka halwa', 'Strawberry pavlova', 'Mango cheesecake', 'Phirni'],
  party: ['Biryani pot feast', 'Tandoori platter', 'Indian curry feast'],
};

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

async function ensureBucketPhotos() {
  fs.mkdirSync(REAL_DIR, { recursive: true });
  const bucketMap = new Map();

  for (const [key, queries] of Object.entries(PHOTO_BUCKETS)) {
    const existing = fs
      .readdirSync(REAL_DIR)
      .filter((f) => f.startsWith(`${key}-`) && /\.(jpg|png|jpeg)$/i.test(f))
      .sort()
      .map((f) => `/dishes/real/${f}`);

    if (existing.length >= 8) {
      bucketMap.set(key, existing);
      continue;
    }

    const seenUrls = new Set();
    const cands = [];
    for (const q of queries) {
      const res = await searchWikimedia(q);
      for (const r of res) {
        if (!seenUrls.has(r.url)) {
          seenUrls.add(r.url);
          cands.push(r);
        }
      }
      if (cands.length >= 14) break;
      await sleep(120);
    }

    const saved = [];
    const target = cands.slice(0, 12);
    for (let i = 0; i < target.length; i += 4) {
      const slice = target.slice(i, i + 4);
      await Promise.all(
        slice.map(async (c, offset) => {
          const idx = i + offset + 1;
          const fileName = `${key}-${String(idx).padStart(2, '0')}${c.ext}`;
          const abs = path.join(REAL_DIR, fileName);
          if (await downloadFile(c.url, abs)) {
            saved.push(`/dishes/real/${fileName}`);
          }
        })
      );
    }

    bucketMap.set(key, saved.length ? saved : ['/dishes/paneer-tikka.jpg']);
    console.log(`Photo bucket [${key}]: ${saved.length} real photos`);
  }

  return bucketMap;
}

async function upsertCategory(restaurantId, spec) {
  const existing = await prisma.menuCategory.findFirst({
    where: {
      restaurantId,
      parentId: spec.parentId ?? null,
      OR: [{ slug: spec.slug }, { name: spec.name }],
    },
  });

  if (existing) {
    return prisma.menuCategory.update({
      where: { id: existing.id },
      data: {
        name: spec.name,
        nameHi: spec.nameHi ?? existing.nameHi,
        slug: spec.slug,
        icon: spec.icon ?? existing.icon,
        description: spec.description ?? existing.description,
        image: spec.image || existing.image,
        sortOrder: spec.sortOrder,
        isSpecial: Boolean(spec.isSpecial),
        isSeasonal: Boolean(spec.isSeasonal),
        isActive: true,
      },
    });
  }

  return prisma.menuCategory.create({
    data: {
      restaurantId,
      parentId: spec.parentId ?? null,
      name: spec.name,
      nameHi: spec.nameHi || null,
      slug: spec.slug,
      icon: spec.icon || '🍽️',
      description: spec.description || null,
      image: spec.image || '/dishes/paneer-tikka.jpg',
      sortOrder: spec.sortOrder ?? 1,
      isActive: true,
      isSpecial: Boolean(spec.isSpecial),
      isSeasonal: Boolean(spec.isSeasonal),
    },
  });
}

async function main() {
  const rest = await prisma.restaurant.findFirst({
    orderBy: { id: 'asc' },
    include: { kitchenStations: true },
  });
  if (!rest) throw new Error('No restaurant found');

  const stationsByCode = new Map(rest.kitchenStations.map((s) => [s.code, s.id]));
  const stMain = stationsByCode.get('MAIN') || rest.kitchenStations[0]?.id;
  const stCurry = stationsByCode.get('CURRY') || stMain;
  const stTandoor = stationsByCode.get('TANDOOR') || stMain;
  const stBev = stationsByCode.get('BEV') || stMain;

  const photos = await ensureBucketPhotos();
  const bucketUsage = new Map();
  const nextPhoto = (key) => {
    const list = photos.get(key) || ['/dishes/paneer-tikka.jpg'];
    const used = bucketUsage.get(key) || 0;
    bucketUsage.set(key, used + 1);
    return list[used % list.length];
  };

  // Rename legacy combined categories cleanly to match recommended order
  const oldBiryani = await prisma.menuCategory.findFirst({
    where: { restaurantId: rest.id, slug: 'biryani-breads' },
  });
  if (oldBiryani) {
    await prisma.menuCategory.update({
      where: { id: oldBiryani.id },
      data: { name: 'Biryani & Rice', nameHi: 'बिरयानी और चावल', slug: 'biryani-rice' },
    });
  }

  const oldDesserts = await prisma.menuCategory.findFirst({
    where: { restaurantId: rest.id, slug: 'desserts' },
  });
  if (oldDesserts) {
    await prisma.menuCategory.update({
      where: { id: oldDesserts.id },
      data: { name: 'Desserts & Ice Cream', nameHi: 'मिठाइयाँ और आइसक्रीम', slug: 'desserts-ice-cream' },
    });
  }

  // Upsert all 24 parent categories in exact recommended order
  const mainOrder = [
    { name: 'Starters & Tandoor', nameHi: 'स्टार्टर्स और तंदूर', slug: 'starters-tandoor', icon: '🍢', description: 'Charcoal-grilled tikkas, kebabs and starters', sortOrder: 1, bucket: null },
    { name: 'Soups & Salads', nameHi: 'सूप और सलाद', slug: 'soups-salads', icon: '🍲', description: 'Warm broths, creamy soups and crisp salads', sortOrder: 2, bucket: 'soup' },
    { name: 'Main Course Curries', nameHi: 'मुख्य व्यंजन', slug: 'main-course-curries', icon: '🍛', description: 'Slow-simmered gravies and classic curries', sortOrder: 3, bucket: null },
    { name: 'Biryani & Rice', nameHi: 'बिरयानी और चावल', slug: 'biryani-rice', icon: '🍚', description: 'Fragrant dum biryani and aromatic rice', sortOrder: 4, bucket: null },
    { name: 'Breads', nameHi: 'रोटी और नान', slug: 'breads', icon: '🫓', description: 'Freshly baked naan, tandoori roti, kulcha and parathas', sortOrder: 5, bucket: 'breads' },
    { name: 'Chinese & Asian', nameHi: 'चाइनीज़ और एशियन', slug: 'chinese-asian', icon: '🥡', description: 'Wok-tossed noodles, manchurian, momos and bowls', sortOrder: 6, bucket: 'chinese' },
    { name: 'Pizza', nameHi: 'पिज़्ज़ा', slug: 'pizza', icon: '🍕', description: 'Stone-baked pizzas with artisanal toppings', sortOrder: 7, bucket: 'pizza' },
    { name: 'Pasta', nameHi: 'पास्ता', slug: 'pasta', icon: '🍝', description: 'Creamy Alfredo, spicy Arrabbiata and baked pastas', sortOrder: 8, bucket: 'pasta' },
    { name: 'Burgers & Sandwiches', nameHi: 'बर्गर और सैंडविच', slug: 'burgers-sandwiches', icon: '🍔', description: 'Juicy burgers, grilled clubs and toasted sandwiches', sortOrder: 9, bucket: 'burger' },
    { name: 'Rolls & Wraps', nameHi: 'रोल्स और रैप्स', slug: 'rolls-wraps', icon: '🌯', description: 'Flaky kathi rolls, shawarma and stuffed wraps', sortOrder: 10, bucket: 'wraps' },
    { name: 'Snacks & Fast Food', nameHi: 'स्नैक्स और फास्ट फूड', slug: 'snacks-fast-food', icon: '🍟', description: 'Crispy fries, samosa, nuggets and nachos', sortOrder: 11, bucket: 'snacks' },
    { name: 'South Indian', nameHi: 'साउथ इंडियन', slug: 'south-indian', icon: '🥞', description: 'Crispy dosas, idli sambar, vada and uttapam', sortOrder: 12, bucket: 'south-indian' },
    { name: 'Breakfast', nameHi: 'नाश्ता', slug: 'breakfast', icon: '🍳', description: 'Morning poha, stuffed parathas and omelettes', sortOrder: 13, bucket: 'breakfast' },
    { name: 'Thali & Combos', nameHi: 'थाली और कॉम्बो', slug: 'thali-combos', icon: '🍱', description: 'Complete regional thalis and value meal boxes', sortOrder: 14, bucket: 'thali' },
    { name: 'Seafood', nameHi: 'सीफूड', slug: 'seafood', icon: '🦐', description: 'Coastal fish curries, prawns and tandoori grills', sortOrder: 15, bucket: 'seafood' },
    { name: 'Beverages', nameHi: 'पेय पदार्थ', slug: 'beverages', icon: '🍹', description: 'Juices, milkshakes, coffee, tea, mocktails & coolers', sortOrder: 16, bucket: null },
    { name: 'Desserts & Ice Cream', nameHi: 'मिठाइयाँ और आइसक्रीम', slug: 'desserts-ice-cream', icon: '🍮', description: 'Traditional sweets, kulfi and artisanal scoops', sortOrder: 17, bucket: null },
    { name: 'Bakery & Confectionery', nameHi: 'बेकरी और केक', slug: 'bakery-confectionery', icon: '🥐', description: 'Fresh croissants, pastries, cakes and cookies', sortOrder: 18, bucket: 'bakery' },
    { name: 'Waffles & Pancakes', nameHi: 'वैफल्स और पैनकेक', slug: 'waffles-pancakes', icon: '🧇', description: 'Belgian waffles and warm pancake stacks', sortOrder: 19, bucket: 'waffles' },
    { name: 'Kids Special', nameHi: 'किड्स स्पेशल', slug: 'kids-special', icon: '🧒', description: 'Mild, fun favorites crafted for kids', sortOrder: 20, bucket: 'kids' },
    { name: 'Healthy & Diet Food', nameHi: 'हेल्दी और डाइट फूड', slug: 'healthy-diet-food', icon: '🥗', description: 'High-protein bowls, keto plates and salads', sortOrder: 21, bucket: 'healthy' },
    { name: "Chef's Special", nameHi: 'शेफ स्पेशल', slug: 'chefs-special', icon: '👨‍🍳', description: 'Curated signature dishes from our head chef', sortOrder: 22, isSpecial: true, bucket: 'chef-spec' },
    { name: 'Seasonal Specials', nameHi: 'सीज़नल स्पेशल', slug: 'seasonal-specials', icon: '✨', description: 'Limited-time seasonal delights', sortOrder: 23, isSeasonal: true, bucket: 'seasonal' },
    { name: 'Party & Family Packs', nameHi: 'पार्टी और फैमिली पैक', slug: 'party-family-packs', icon: '🎉', description: 'Generous group buckets and sharing combos', sortOrder: 24, bucket: 'party' },
  ];

  const cats = {};
  for (const spec of mainOrder) {
    const c = await upsertCategory(rest.id, {
      ...spec,
      image: spec.bucket ? photos.get(spec.bucket)?.[0] : undefined,
    });
    cats[spec.slug] = c;
  }

  // Upsert Subcategories (12 Beverages + Soups/Salads + Burgers/Sandwiches + Desserts + Bakery)
  const subSpecs = [
    // Soups & Salads
    { parent: 'soups-salads', name: 'Soups', slug: 'soups', icon: '🍲', sortOrder: 1, bucket: 'soup' },
    { parent: 'soups-salads', name: 'Salads', slug: 'salads', icon: '🥗', sortOrder: 2, bucket: 'salad' },
    // Burgers & Sandwiches
    { parent: 'burgers-sandwiches', name: 'Burgers', slug: 'burgers', icon: '🍔', sortOrder: 1, bucket: 'burger' },
    { parent: 'burgers-sandwiches', name: 'Sandwiches', slug: 'sandwiches', icon: '🥪', sortOrder: 2, bucket: 'sandwich' },
    // All 12 Beverages Subcategories
    { parent: 'beverages', name: 'Fresh Juices', slug: 'fresh-juices', icon: '🧃', sortOrder: 1, bucket: 'juice' },
    { parent: 'beverages', name: 'Milkshakes', slug: 'milkshakes', icon: '🥤', sortOrder: 2, bucket: 'juice' },
    { parent: 'beverages', name: 'Coffee', slug: 'coffee', icon: '☕', sortOrder: 3, bucket: 'hot-bev' },
    { parent: 'beverages', name: 'Tea', slug: 'tea', icon: '🫖', sortOrder: 4, bucket: 'tea' },
    { parent: 'beverages', name: 'Mocktails', slug: 'mocktails', icon: '🍸', sortOrder: 5, bucket: 'juice' },
    { parent: 'beverages', name: 'Soft Drinks', slug: 'soft-drinks', icon: '🫧', sortOrder: 6, bucket: 'soft-drink' },
    { parent: 'beverages', name: 'Lassi & Traditional Drinks', slug: 'lassi-traditional-drinks', icon: '🥛', sortOrder: 7, bucket: 'smoothie' },
    { parent: 'beverages', name: 'Smoothies', slug: 'smoothies', icon: '🍓', sortOrder: 8, bucket: 'smoothie' },
    { parent: 'beverages', name: 'Hot Beverages', slug: 'hot-beverages', icon: '☕', sortOrder: 9, bucket: 'hot-bev' },
    { parent: 'beverages', name: 'Iced Tea', slug: 'iced-tea', icon: '🧊', sortOrder: 10, bucket: 'tea' },
    { parent: 'beverages', name: 'Energy & Sports Drinks', slug: 'energy-sports-drinks', icon: '⚡', sortOrder: 11, bucket: 'energy' },
    { parent: 'beverages', name: 'Water & Packaged Drinks', slug: 'water-packaged-drinks', icon: '💧', sortOrder: 12, bucket: 'water' },
    // Desserts & Ice Cream
    { parent: 'desserts-ice-cream', name: 'Indian Sweets', slug: 'indian-sweets', icon: '🍮', sortOrder: 1, bucket: 'seasonal' },
    { parent: 'desserts-ice-cream', name: 'Ice Cream & Frozen Desserts', slug: 'ice-cream-frozen-desserts', icon: '🍨', sortOrder: 2, bucket: 'ice-cream' },
    // Bakery & Confectionery
    { parent: 'bakery-confectionery', name: 'Cakes & Pastries', slug: 'cakes-pastries', icon: '🍰', sortOrder: 1, bucket: 'bakery' },
    { parent: 'bakery-confectionery', name: 'Bread & Cookies', slug: 'bread-cookies', icon: '🥐', sortOrder: 2, bucket: 'bakery' },
  ];

  const subs = {};
  for (const s of subSpecs) {
    const parentCat = cats[s.parent];
    const sub = await upsertCategory(rest.id, {
      ...s,
      parentId: parentCat.id,
      image: photos.get(s.bucket)?.[0],
    });
    subs[s.slug] = sub;
  }

  // Move Naan & Kulcha items from Biryani & Rice into Breads
  const breadsCat = cats['breads'];
  const biryaniCat = cats['biryani-rice'];
  const breadItemsToMove = await prisma.menuItem.findMany({
    where: {
      restaurantId: rest.id,
      categoryId: biryaniCat.id,
      OR: [{ name: { contains: 'Naan' } }, { name: { contains: 'Kulcha' } }],
    },
    select: { id: true },
  });
  if (breadItemsToMove.length > 0) {
    await prisma.menuItem.updateMany({
      where: { id: { in: breadItemsToMove.map((x) => x.id) } },
      data: { categoryId: breadsCat.id },
    });
  }

  // Link existing Beverages into Beverages subcategories
  const bevItems = await prisma.menuItem.findMany({
    where: { restaurantId: rest.id, categoryId: cats['beverages'].id, subcategoryId: null },
    select: { id: true, name: true },
  });
  for (const b of bevItems) {
    const n = b.name.toLowerCase();
    let subId = subs['mocktails'].id;
    if (n.includes('lassi')) subId = subs['lassi-traditional-drinks'].id;
    else if (n.includes('milkshake')) subId = subs['milkshakes'].id;
    else if (n.includes('coffee')) subId = subs['coffee'].id;
    else if (n.includes('iced tea')) subId = subs['iced-tea'].id;
    else if (n.includes('mojito')) subId = subs['mocktails'].id;
    else if (n.includes('nimbu') || n.includes('lime')) subId = subs['fresh-juices'].id;
    await prisma.menuItem.update({ where: { id: b.id }, data: { subcategoryId: subId } });
  }

  // Link existing Desserts into Indian Sweets vs Ice Cream & Frozen Desserts
  const desItems = await prisma.menuItem.findMany({
    where: { restaurantId: rest.id, categoryId: cats['desserts-ice-cream'].id, subcategoryId: null },
    select: { id: true, name: true },
  });
  for (const d of desItems) {
    const n = d.name.toLowerCase();
    const isIce = n.includes('kulfi') || n.includes('sorbet') || n.includes('sundae');
    await prisma.menuItem.update({
      where: { id: d.id },
      data: { subcategoryId: isIce ? subs['ice-cream-frozen-desserts'].id : subs['indian-sweets'].id },
    });
  }

  // Curated new dishes covering all new categories & subcategories
  const newDishes = [
    // Soups & Salads
    { cat: 'soups-salads', sub: 'soups', name: 'Roasted Tomato Basil Soup', diet: 'VEGAN', spice: 'MILD', price: 180, bucket: 'soup', station: stCurry, tags: ['Vegan', 'Gluten-Free'], desc: 'Velvety vine-ripened tomato soup finished with sweet basil and garlic croutons.' },
    { cat: 'soups-salads', sub: 'soups', name: 'Sweet Corn Veg Soup', diet: 'VEGAN', spice: 'MILD', price: 170, bucket: 'soup', station: stCurry, tags: ['Vegan'], desc: 'Comforting sweet corn broth with finely diced carrots and spring onions.' },
    { cat: 'soups-salads', sub: 'soups', name: 'Hot & Sour Vegetable Soup', diet: 'VEGAN', spice: 'SPICY', price: 185, bucket: 'soup', station: stCurry, tags: ['Vegan'], desc: 'Tangy peppery Indo-Chinese broth loaded with mushrooms, bamboo shoots and tofu.' },
    { cat: 'soups-salads', sub: 'soups', name: 'Veg Manchow Soup', diet: 'VEGAN', spice: 'MEDIUM', price: 190, bucket: 'soup', station: stCurry, tags: ['Vegan'], desc: 'Soy-garlic spicy broth topped with crispy fried noodles.', best: true },
    { cat: 'soups-salads', sub: 'soups', name: 'Chicken Manchow Soup', diet: 'NON_VEG', spice: 'MEDIUM', price: 220, bucket: 'soup', station: stCurry, tags: ['High-Protein'], desc: 'Hearty shredded chicken and ginger-garlic soup served with crispy noodles.' },
    { cat: 'soups-salads', sub: 'salads', name: 'Classic Caesar Salad', diet: 'VEG', spice: 'NONE', price: 260, bucket: 'salad', station: stMain, tags: ['High-Protein'], desc: 'Crisp romaine lettuce, shaved parmesan, herb croutons and creamy Caesar dressing.' },
    { cat: 'soups-salads', sub: 'salads', name: 'Fresh Farm Green Salad', diet: 'VEGAN', spice: 'NONE', price: 140, bucket: 'salad', station: stMain, tags: ['Vegan', 'Gluten-Free', 'Low-Carb'], desc: 'Sliced cucumber, tomatoes, radish, red onion and lemon wedges.' },
    { cat: 'soups-salads', sub: 'salads', name: 'Mediterranean Greek Salad', diet: 'VEG', spice: 'NONE', price: 280, bucket: 'salad', station: stMain, tags: ['Gluten-Free', 'Keto'], desc: 'Kalamata olives, feta cheese, bell peppers and extra-virgin olive oil.' },
    { cat: 'soups-salads', sub: 'salads', name: 'Grilled Tandoori Chicken Salad', diet: 'NON_VEG', spice: 'MEDIUM', price: 320, bucket: 'salad', station: stMain, tags: ['Gluten-Free', 'High-Protein', 'Keto'], desc: 'Charred tandoori chicken strips over baby greens with mint vinaigrette.' },

    // Breads (add extra breads beyond moved Naan/Kulcha)
    { cat: 'breads', name: 'Tandoori Butter Roti', diet: 'VEG', spice: 'NONE', price: 45, bucket: 'breads', station: stTandoor, tags: [], desc: 'Whole wheat clay-oven flatbread brushed with melted butter.' },
    { cat: 'breads', name: 'Flaky Laccha Paratha', diet: 'VEG', spice: 'NONE', price: 75, bucket: 'breads', station: stTandoor, tags: [], desc: 'Multi-layered crisp tandoori paratha finished with pure ghee.', best: true },
    { cat: 'breads', name: 'Roomali Handkerchief Roti', diet: 'VEGAN', spice: 'NONE', price: 65, bucket: 'breads', station: stTandoor, tags: ['Vegan'], desc: 'Paper-thin soft flatbread tossed and cooked on an inverted tawa.' },
    { cat: 'breads', name: 'Ajwaini Missi Roti', diet: 'VEG', spice: 'MILD', price: 65, bucket: 'breads', station: stTandoor, tags: ['High-Protein'], desc: 'Traditional spiced gram-flour and whole-wheat tandoori bread.' },
    { cat: 'breads', name: 'Melted Cheese Chilli Naan', diet: 'VEG', spice: 'MEDIUM', price: 115, bucket: 'breads', station: stTandoor, tags: [], desc: 'Stuffed molten cheddar-mozzarella naan topped with fresh green chillies.' },

    // Chinese & Asian
    { cat: 'chinese-asian', name: 'Veg Hakka Noodles', diet: 'VEGAN', spice: 'MEDIUM', price: 240, bucket: 'chinese', station: stMain, tags: ['Vegan'], desc: 'Wok-tossed noodles with crunchy cabbage, bell peppers, soy and toasted sesame.', best: true },
    { cat: 'chinese-asian', name: 'Crispy Veg Manchurian Gravy', diet: 'VEGAN', spice: 'MEDIUM', price: 260, bucket: 'chinese', station: stMain, tags: ['Vegan'], desc: 'Golden vegetable dumplings simmered in garlic-soy coriander gravy.' },
    { cat: 'chinese-asian', name: 'Steamed Tibetan Veg Momos (8 pcs)', diet: 'VEGAN', spice: 'MEDIUM', price: 190, bucket: 'chinese', station: stMain, tags: ['Vegan'], desc: 'Delicate steamed dumplings stuffed with spiced veggies and red chilli chutney.', pop: true },
    { cat: 'chinese-asian', name: 'Tandoori Chicken Momos (8 pcs)', diet: 'NON_VEG', spice: 'SPICY', price: 250, bucket: 'chinese', station: stTandoor, tags: ['High-Protein'], desc: 'Charcoal-roasted juicy chicken dumplings glazed with tandoori masala.' },
    { cat: 'chinese-asian', name: 'Crispy Honey Chilli Paneer', diet: 'VEG', spice: 'SPICY', price: 295, bucket: 'chinese', station: stMain, tags: ['High-Protein'], desc: 'Wok-fried paneer tossed with diced capsicum, honey and crushed Sichuan chillies.' },
    { cat: 'chinese-asian', name: 'Schezwan Chicken Fried Rice', diet: 'NON_VEG', spice: 'SPICY', price: 280, bucket: 'chinese', station: stMain, tags: ['High-Protein'], desc: 'Fiery wok-seared basmati fried rice with tender chicken and egg ribbons.' },
    { cat: 'chinese-asian', name: 'Crispy Vegetable Spring Rolls', diet: 'VEGAN', spice: 'MILD', price: 210, bucket: 'chinese', station: stMain, tags: ['Vegan'], desc: 'Golden pastry rolls packed with glass noodles and julienned vegetables.' },
    { cat: 'chinese-asian', name: 'Kung Pao Cashew Chicken', diet: 'NON_VEG', spice: 'SPICY', price: 340, bucket: 'chinese', station: stMain, tags: ['High-Protein'], desc: 'Stir-fried chicken with roasted cashews, dried red chillies and scallions.' },

    // Pizza
    { cat: 'pizza', name: 'Classic Margherita Pizza', diet: 'VEG', spice: 'NONE', price: 320, bucket: 'pizza', station: stMain, tags: [], desc: 'San Marzano tomato sauce, fresh buffalo mozzarella and aromatic basil leaves.', best: true },
    { cat: 'pizza', name: 'Farmhouse Garden Pizza', diet: 'VEG', spice: 'MILD', price: 390, bucket: 'pizza', station: stMain, tags: [], desc: 'Loaded with crisp bell peppers, sweet corn, mushrooms, red onions and olives.' },
    { cat: 'pizza', name: 'Smoky Pepperoni Pizza', diet: 'NON_VEG', spice: 'MEDIUM', price: 460, bucket: 'pizza', station: stMain, tags: ['High-Protein'], desc: 'Artisanal crust topped with spiced chicken pepperoni and bubbling mozzarella.', pop: true },
    { cat: 'pizza', name: 'Tandoori Paneer Tikka Pizza', diet: 'VEG', spice: 'MEDIUM', price: 420, bucket: 'pizza', station: stMain, tags: [], desc: 'Spiced makhani base topped with smoky paneer tikka cubes and pickled onions.', chef: true },
    { cat: 'pizza', name: 'Four Cheese Quattro Formaggi', diet: 'VEG', spice: 'NONE', price: 440, bucket: 'pizza', station: stMain, tags: [], desc: 'Mozzarella, aged cheddar, parmesan and creamy gorgonzola on crispy crust.' },
    { cat: 'pizza', name: 'BBQ Chicken Feast Pizza', diet: 'NON_VEG', spice: 'MEDIUM', price: 450, bucket: 'pizza', station: stMain, tags: ['High-Protein'], desc: 'Hickory barbecue glazed chicken, caramelized onions and sweet jalapenos.' },
    { cat: 'pizza', name: 'Peri-Peri Mushroom & Olive Pizza', diet: 'VEG', spice: 'SPICY', price: 380, bucket: 'pizza', station: stMain, tags: [], desc: 'Roasted button mushrooms, black olives and fiery peri-peri drizzle.' },

    // Pasta
    { cat: 'pasta', name: 'Creamy Alfredo Penne', diet: 'VEG', spice: 'NONE', price: 340, bucket: 'pasta', station: stMain, tags: [], desc: 'Silky garlic parmesan cream sauce tossed with penne, broccoli and sweet corn.', best: true },
    { cat: 'pasta', name: 'Spicy Penne Arrabbiata', diet: 'VEGAN', spice: 'SPICY', price: 310, bucket: 'pasta', station: stMain, tags: ['Vegan'], desc: 'Slow-simmered chunky tomato sauce infused with garlic, chilli flakes and olives.' },
    { cat: 'pasta', name: 'Baked Macaroni & Cheese', diet: 'VEG', spice: 'NONE', price: 350, bucket: 'pasta', station: stMain, tags: [], desc: 'Bubbling three-cheese macaroni topped with golden herb-parmesan crust.', pop: true },
    { cat: 'pasta', name: 'Chicken Alfredo Fettuccine', diet: 'NON_VEG', spice: 'NONE', price: 395, bucket: 'pasta', station: stMain, tags: ['High-Protein'], desc: 'Herb-grilled chicken breast slices folded into rich parmesan cream pasta.' },
    { cat: 'pasta', name: 'Desi Makhani Pink Sauce Pasta', diet: 'VEG', spice: 'MEDIUM', price: 360, bucket: 'pasta', station: stMain, tags: [], desc: 'Fusion blend of creamy Alfredo and spicy tomato makhani gravy.', chef: true },
    { cat: 'pasta', name: 'Basil Pesto Pine Nut Fusilli', diet: 'VEG', spice: 'NONE', price: 370, bucket: 'pasta', station: stMain, tags: [], desc: 'Fresh sweet basil pesto, roasted pine nuts, cherry tomatoes and parmesan.' },
    { cat: 'pasta', name: 'Spaghetti Aglio e Olio', diet: 'VEGAN', spice: 'MEDIUM', price: 295, bucket: 'pasta', station: stMain, tags: ['Vegan'], desc: 'Extra-virgin olive oil, toasted golden garlic, parsley and crushed red pepper.' },

    // Burgers & Sandwiches (with Burgers & Sandwiches subcategories)
    { cat: 'burgers-sandwiches', sub: 'burgers', name: 'Crispy Herb Veg Burger', diet: 'VEG', spice: 'MILD', price: 195, bucket: 'burger', station: stMain, tags: [], desc: 'Golden vegetable-cheese patty with crisp lettuce, pickles and chipotle mayo.' },
    { cat: 'burgers-sandwiches', sub: 'burgers', name: 'Double Crunch Chicken Burger', diet: 'NON_VEG', spice: 'MEDIUM', price: 265, bucket: 'burger', station: stMain, tags: ['High-Protein'], desc: 'Buttermilk fried chicken fillets stacked with cheddar, slaw and garlic aioli.', best: true },
    { cat: 'burgers-sandwiches', sub: 'burgers', name: 'Tandoori Paneer Melt Burger', diet: 'VEG', spice: 'MEDIUM', price: 235, bucket: 'burger', station: stMain, tags: [], desc: 'Charcoal-grilled paneer slab glazed with mint mayo inside a toasted brioche bun.' },
    { cat: 'burgers-sandwiches', sub: 'burgers', name: 'Smoky BBQ Lamb Burger', diet: 'NON_VEG', spice: 'MEDIUM', price: 310, bucket: 'burger', station: stMain, tags: ['High-Protein'], desc: 'Juicy grilled lamb patty with caramelized onions and smoky barbecue glaze.' },
    { cat: 'burgers-sandwiches', sub: 'sandwiches', name: 'Bombay Masala Cheese Grill', diet: 'VEG', spice: 'MEDIUM', price: 185, bucket: 'sandwich', station: stMain, tags: [], desc: 'Spiced potato, green chutney, onions, tomatoes and molten cheese grilled crisp.', pop: true },
    { cat: 'burgers-sandwiches', sub: 'sandwiches', name: 'Triple Decker Classic Club', diet: 'NON_VEG', spice: 'MILD', price: 275, bucket: 'sandwich', station: stMain, tags: ['High-Protein'], desc: 'Three-tier toasted bread layered with grilled chicken, fried egg, lettuce and cheese.' },
    { cat: 'burgers-sandwiches', sub: 'sandwiches', name: 'Spinach Corn & Cheese Toastie', diet: 'VEG', spice: 'NONE', price: 205, bucket: 'sandwich', station: stMain, tags: [], desc: 'Creamy sauteed baby spinach and sweet corn melted inside sourdough bread.' },
    { cat: 'burgers-sandwiches', sub: 'sandwiches', name: 'Peri-Peri Paneer Panini', diet: 'VEG', spice: 'SPICY', price: 230, bucket: 'sandwich', station: stMain, tags: [], desc: 'Pressed artisanal panini stuffed with peri-peri paneer and roasted peppers.' },

    // Rolls & Wraps
    { cat: 'rolls-wraps', name: 'Paneer Tikka Kathi Roll', diet: 'VEG', spice: 'MEDIUM', price: 220, bucket: 'wraps', station: stTandoor, tags: ['High-Protein'], desc: 'Flaky laccha paratha rolled with smoky paneer tikka, mint chutney and crunchy onions.', best: true },
    { cat: 'rolls-wraps', name: 'Double Egg Chicken Kathi Roll', diet: 'NON_VEG', spice: 'SPICY', price: 250, bucket: 'wraps', station: stTandoor, tags: ['High-Protein'], desc: 'Kolkata-style egg-coated paratha stuffed with juicy spiced chicken skewers.' },
    { cat: 'rolls-wraps', name: 'Classic Lebanese Chicken Shawarma', diet: 'NON_VEG', spice: 'MEDIUM', price: 235, bucket: 'wraps', station: stMain, tags: ['High-Protein'], desc: 'Rotisserie-style spiced chicken wrapped with garlic toum, fries and pickles.', pop: true },
    { cat: 'rolls-wraps', name: 'Crispy Falafel & Hummus Wrap', diet: 'VEGAN', spice: 'MILD', price: 215, bucket: 'wraps', station: stMain, tags: ['Vegan'], desc: 'Warm pita wrap packed with herb falafel, creamy hummus and tahini drizzle.' },
    { cat: 'rolls-wraps', name: 'Mutton Seekh Kebab Roll', diet: 'NON_VEG', spice: 'SPICY', price: 290, bucket: 'wraps', station: stTandoor, tags: ['High-Protein'], desc: 'Charred minced mutton seekh rolled in buttered paratha with green chilli chutney.' },
    { cat: 'rolls-wraps', name: 'Crispy Schezwan Noodle Wrap', diet: 'VEGAN', spice: 'SPICY', price: 195, bucket: 'wraps', station: stMain, tags: ['Vegan'], desc: 'Tortilla wrap packed with fiery Schezwan noodles and crunchy Manchurian bites.' },

    // Snacks & Fast Food
    { cat: 'snacks-fast-food', name: 'Peri-Peri Salted French Fries', diet: 'VEGAN', spice: 'MEDIUM', price: 145, bucket: 'snacks', station: stMain, tags: ['Vegan', 'Gluten-Free'], desc: 'Golden double-fried potato fries dusted with tangy peri-peri spice.', best: true },
    { cat: 'snacks-fast-food', name: 'Crispy Punjabi Samosa (2 pcs)', diet: 'VEGAN', spice: 'MEDIUM', price: 95, bucket: 'snacks', station: stMain, tags: ['Vegan'], desc: 'Flaky pastry triangles filled with spiced potatoes, peas and tamarind chutney.', pop: true },
    { cat: 'snacks-fast-food', name: 'Loaded Mexicana Cheese Nachos', diet: 'VEG', spice: 'MILD', price: 245, bucket: 'snacks', station: stMain, tags: ['Gluten-Free'], desc: 'Crispy tortilla chips smothered in warm nacho cheese, salsa, sour cream and jalapenos.' },
    { cat: 'snacks-fast-food', name: 'Golden Crispy Chicken Nuggets (8 pcs)', diet: 'NON_VEG', spice: 'NONE', price: 225, bucket: 'snacks', station: stMain, tags: ['High-Protein'], desc: 'Tender crunchy chicken bites served with honey mustard and smoky BBQ dip.' },
    { cat: 'snacks-fast-food', name: 'Mumbai Masala Vada Pav (2 pcs)', diet: 'VEGAN', spice: 'SPICY', price: 120, bucket: 'snacks', station: stMain, tags: ['Vegan'], desc: 'Hot spiced potato fritters tucked in buttered pav with dry garlic chutney.' },
    { cat: 'snacks-fast-food', name: 'Cheese Burst Garlic Bread (4 pcs)', diet: 'VEG', spice: 'NONE', price: 175, bucket: 'snacks', station: stMain, tags: [], desc: 'Oven-toasted garlic baguettes topped with bubbling mozzarella and oregano.' },

    // South Indian
    { cat: 'south-indian', name: 'Crispy Ghee Masala Dosa', diet: 'VEG', spice: 'MILD', price: 195, bucket: 'south-indian', station: stMain, tags: ['Gluten-Free'], desc: 'Golden fermented rice crepe stuffed with spiced potato masala, coconut chutney and sambar.', best: true },
    { cat: 'south-indian', name: 'Mysore Red Chutney Masala Dosa', diet: 'VEG', spice: 'SPICY', price: 215, bucket: 'south-indian', station: stMain, tags: ['Gluten-Free'], desc: 'Crisp dosa smeared with fiery Mysore garlic-chilli chutney and potato filling.' },
    { cat: 'south-indian', name: 'Steamed Idli & Sambar (3 pcs)', diet: 'VEGAN', spice: 'NONE', price: 130, bucket: 'south-indian', station: stMain, tags: ['Vegan', 'Gluten-Free'], desc: 'Pillow-soft steamed rice cakes served with piping hot drumstick sambar and chutneys.' },
    { cat: 'south-indian', name: 'Crispy Medu Vada (2 pcs)', diet: 'VEGAN', spice: 'MILD', price: 140, bucket: 'south-indian', station: stMain, tags: ['Vegan', 'Gluten-Free', 'High-Protein'], desc: 'Savory urad dal donuts studded with whole black pepper and curry leaves.', pop: true },
    { cat: 'south-indian', name: 'Onion Tomato Masala Uttapam', diet: 'VEGAN', spice: 'MILD', price: 185, bucket: 'south-indian', station: stMain, tags: ['Vegan', 'Gluten-Free'], desc: 'Thick fluffy rice-lentil pancake topped with caramelized onions, tomatoes and coriander.' },
    { cat: 'south-indian', name: 'Rava Onion Podi Dosa', diet: 'VEG', spice: 'MEDIUM', price: 210, bucket: 'south-indian', station: stMain, tags: [], desc: 'Lacy semolina crepe sprinkled with roasted gun-powder podi and pure ghee.' },

    // Breakfast
    { cat: 'breakfast', name: 'Indori Kanda Poha & Sev', diet: 'VEGAN', spice: 'MILD', price: 120, bucket: 'breakfast', station: stMain, tags: ['Vegan', 'Gluten-Free'], desc: 'Fluffy flattened rice tempered with mustard seeds, peanuts, lemon and crunchy ratlami sev.' },
    { cat: 'breakfast', name: 'Tandoori Aloo Paratha & Curd', diet: 'VEG', spice: 'MILD', price: 155, bucket: 'breakfast', station: stTandoor, tags: [], desc: 'Whole-wheat flatbread stuffed with spiced mashed potato, white butter and pickle.', best: true },
    { cat: 'breakfast', name: 'Punjabi Paneer Paratha Plate', diet: 'VEG', spice: 'MILD', price: 185, bucket: 'breakfast', station: stTandoor, tags: ['High-Protein'], desc: 'Hearty paneer-herbs stuffed paratha served with cooling yogurt and mango pickle.' },
    { cat: 'breakfast', name: 'Fluffy Masala Cheese Omelette', diet: 'EGG', spice: 'MEDIUM', price: 165, bucket: 'breakfast', station: stMain, tags: ['Gluten-Free', 'High-Protein', 'Keto'], desc: 'Three-egg omelette folded with onions, chillies, cheddar and toasted sourdough.' },
    { cat: 'breakfast', name: 'Chole Bhature Platter', diet: 'VEG', spice: 'MEDIUM', price: 220, bucket: 'breakfast', station: stMain, tags: [], desc: 'Puffy golden bhaturas paired with tangy Amritsari pindi chole and pickled onions.', pop: true },
    { cat: 'breakfast', name: 'Avocado & Poached Egg Toast', diet: 'EGG', spice: 'NONE', price: 275, bucket: 'breakfast', station: stMain, tags: ['High-Protein'], desc: 'Smashed Hass avocado, chilli flakes and sesame over artisan multigrain toast.' },

    // Thali & Combos
    { cat: 'thali-combos', name: 'Royal Vegetarian Feast Thali', diet: 'VEG', spice: 'MEDIUM', price: 390, bucket: 'thali', station: stCurry, tags: [], desc: 'Paneer curry, Dal Makhani, seasonal veg, 2 rotis, jeera pulao, raita, papad & gulab jamun.', best: true },
    { cat: 'thali-combos', name: 'Maharaja Non-Veg Special Thali', diet: 'NON_VEG', spice: 'SPICY', price: 490, bucket: 'thali', station: stCurry, tags: ['High-Protein'], desc: 'Butter Chicken, Mutton Rogan Josh, Dal Tadka, biryani, garlic naan, raita & sweet.', chef: true },
    { cat: 'thali-combos', name: 'Dal Makhani & Garlic Naan Box', diet: 'VEG', spice: 'MILD', price: 275, bucket: 'thali', station: stCurry, tags: [], desc: '24-hour Dal Makhani served with 2 flaky garlic naans and pickled onions.' },
    { cat: 'thali-combos', name: 'Butter Chicken & Pulao Meal Bowl', diet: 'NON_VEG', spice: 'MEDIUM', price: 340, bucket: 'thali', station: stCurry, tags: ['Gluten-Free', 'High-Protein'], desc: 'Rich creamy Butter Chicken served alongside fragrant jeera basmati rice.', pop: true },
    { cat: 'thali-combos', name: 'South Indian Mini Tiffin Combo', diet: 'VEG', spice: 'MILD', price: 250, bucket: 'thali', station: stMain, tags: ['Gluten-Free'], desc: 'Mini masala dosa, 2 idlis, 1 medu vada, sambar, chutneys and filter coffee.' },
    { cat: 'thali-combos', name: 'Indo-Chinese Noodles & Manchurian Box', diet: 'VEGAN', spice: 'MEDIUM', price: 265, bucket: 'thali', station: stMain, tags: ['Vegan'], desc: 'Veg Hakka Noodles paired with Veg Manchurian gravy and 2 crispy spring rolls.' },

    // Seafood
    { cat: 'seafood', name: 'Goan Coconut Fish Curry', diet: 'NON_VEG', spice: 'MEDIUM', price: 440, bucket: 'seafood', station: stCurry, tags: ['Gluten-Free', 'High-Protein'], desc: 'Fresh kingfish simmered in tangy coconut, kokum and Kashmiri chilli gravy.', best: true },
    { cat: 'seafood', name: 'Crispy Amritsari Fish Fry', diet: 'NON_VEG', spice: 'SPICY', price: 395, bucket: 'seafood', station: stTandoor, tags: ['High-Protein'], desc: 'Carom-spiced batter-fried river sole fillets served with mint chutney.', pop: true },
    { cat: 'seafood', name: 'Malabar Pepper Prawn Masala', diet: 'NON_VEG', spice: 'SPICY', price: 480, bucket: 'seafood', station: stCurry, tags: ['Gluten-Free', 'High-Protein'], desc: 'Jumbo tiger prawns tossed with curry leaves, shallots and crushed black pepper.' },
    { cat: 'seafood', name: 'Garlic Butter Grilled Prawns', diet: 'NON_VEG', spice: 'MILD', price: 510, bucket: 'seafood', station: stTandoor, tags: ['Gluten-Free', 'Keto', 'High-Protein'], desc: 'Charcoal-seared jumbo prawns basted in roasted garlic parsley butter.', chef: true },
    { cat: 'seafood', name: 'Tandoori Ajwaini Whole Pomfret', diet: 'NON_VEG', spice: 'MEDIUM', price: 560, bucket: 'seafood', station: stTandoor, tags: ['Gluten-Free', 'Keto', 'High-Protein'], desc: 'Whole silver pomfret marinated in yogurt spices and roasted in clay tandoor.' },
    { cat: 'seafood', name: 'Kerala Fish Moilee', diet: 'NON_VEG', spice: 'MILD', price: 450, bucket: 'seafood', station: stCurry, tags: ['Gluten-Free'], desc: 'Delicate turmeric coconut milk fish stew tempered with mustard and curry leaves.' },

    // Beverages - missing subcategories
    { cat: 'beverages', sub: 'fresh-juices', name: 'Cold-Pressed Valencia Orange Juice', diet: 'VEGAN', spice: 'NONE', price: 150, bucket: 'juice', station: stBev, tags: ['Vegan', 'Gluten-Free'], desc: '100% pure freshly pressed sweet Valencia oranges, zero added sugar.' },
    { cat: 'beverages', sub: 'fresh-juices', name: 'Fresh Watermelon Mint Cooler', diet: 'VEGAN', spice: 'NONE', price: 130, bucket: 'juice', station: stBev, tags: ['Vegan', 'Gluten-Free'], desc: 'Hydrating chilled watermelon juice muddled with garden mint and black salt.' },
    { cat: 'beverages', sub: 'fresh-juices', name: 'Ruby Pomegranate Fresh Juice', diet: 'VEGAN', spice: 'NONE', price: 175, bucket: 'juice', station: stBev, tags: ['Vegan', 'Gluten-Free'], desc: 'Antioxidant-rich freshly extracted pomegranate juice.' },
    { cat: 'beverages', sub: 'tea', name: 'Adrak Elaichi Masala Chai', diet: 'VEG', spice: 'NONE', price: 75, bucket: 'tea', station: stBev, tags: ['Gluten-Free'], desc: 'Slow-brewed Assam tea infused with crushed ginger and green cardamom.', best: true },
    { cat: 'beverages', sub: 'tea', name: 'Kashmiri Saffron Kahwa', diet: 'VEGAN', spice: 'NONE', price: 120, bucket: 'tea', station: stBev, tags: ['Vegan', 'Gluten-Free'], desc: 'Fragrant green tea brewed with saffron strands, cinnamon and slivered almonds.' },
    { cat: 'beverages', sub: 'tea', name: 'Darjeeling First Flush Black Tea', diet: 'VEGAN', spice: 'NONE', price: 95, bucket: 'tea', station: stBev, tags: ['Vegan', 'Gluten-Free'], desc: 'Delicate floral single-estate Darjeeling tea served hot.' },
    { cat: 'beverages', sub: 'soft-drinks', name: 'Chilled Classic Cola (330ml)', diet: 'VEGAN', spice: 'NONE', price: 65, bucket: 'soft-drink', station: stBev, tags: ['Vegan', 'Gluten-Free'], desc: 'Ice-cold sparkling cola served with fresh lemon slice.' },
    { cat: 'beverages', sub: 'soft-drinks', name: 'Craft Spicy Ginger Ale', diet: 'VEGAN', spice: 'MILD', price: 95, bucket: 'soft-drink', station: stBev, tags: ['Vegan', 'Gluten-Free'], desc: 'Crisp sparkling ginger soda with a zesty botanical finish.' },
    { cat: 'beverages', sub: 'soft-drinks', name: 'Sparkling Lemon-Lime Soda', diet: 'VEGAN', spice: 'NONE', price: 65, bucket: 'soft-drink', station: stBev, tags: ['Vegan', 'Gluten-Free'], desc: 'Refreshing chilled fizzy lemon-lime refresher.' },
    { cat: 'beverages', sub: 'smoothies', name: 'Triple Berry Greek Yogurt Smoothie', diet: 'VEG', spice: 'NONE', price: 195, bucket: 'smoothie', station: stBev, tags: ['Gluten-Free', 'High-Protein'], desc: 'Blueberries, strawberries and raspberries blended thick with Greek yogurt.', pop: true },
    { cat: 'beverages', sub: 'smoothies', name: 'Alphonso Mango Chia Smoothie', diet: 'VEGAN', spice: 'NONE', price: 185, bucket: 'smoothie', station: stBev, tags: ['Vegan', 'Gluten-Free'], desc: 'Creamy coconut-mango smoothie topped with soaked chia seeds.' },
    { cat: 'beverages', sub: 'smoothies', name: 'Peanut Butter Banana Protein Shake', diet: 'VEG', spice: 'NONE', price: 210, bucket: 'smoothie', station: stBev, tags: ['Gluten-Free', 'High-Protein'], desc: 'Roasted peanut butter, ripe banana, oats and chilled milk.' },
    { cat: 'beverages', sub: 'hot-beverages', name: 'Belgian Dark Hot Chocolate', diet: 'VEG', spice: 'NONE', price: 180, bucket: 'hot-bev', station: stBev, tags: ['Gluten-Free'], desc: 'Velvety melted 70% dark chocolate steamed with milk and cocoa foam.', best: true },
    { cat: 'beverages', sub: 'hot-beverages', name: 'Golden Haldi Turmeric Latte', diet: 'VEG', spice: 'NONE', price: 135, bucket: 'hot-bev', station: stBev, tags: ['Gluten-Free'], desc: 'Warm spiced turmeric milk sweetened lightly with wildflower honey.' },
    { cat: 'beverages', sub: 'hot-beverages', name: 'Classic Artisan Cappuccino', diet: 'VEG', spice: 'NONE', price: 155, bucket: 'hot-bev', station: stBev, tags: ['Gluten-Free'], desc: 'Double-shot roasted Arabica espresso topped with silky micro-foam.' },
    { cat: 'beverages', sub: 'energy-sports-drinks', name: 'Citrus Electrolyte Energy Cooler', diet: 'VEGAN', spice: 'NONE', price: 145, bucket: 'energy', station: stBev, tags: ['Vegan', 'Gluten-Free'], desc: 'Zesty orange-lime mineral hydration drink for instant energy.' },
    { cat: 'beverages', sub: 'energy-sports-drinks', name: 'Sparkling Berry Energy Boost', diet: 'VEGAN', spice: 'NONE', price: 165, bucket: 'energy', station: stBev, tags: ['Vegan', 'Gluten-Free'], desc: 'Chilled taurine-free natural berry & ginseng fizz.' },
    { cat: 'beverages', sub: 'water-packaged-drinks', name: 'Himalayan Natural Mineral Water (1L)', diet: 'VEGAN', spice: 'NONE', price: 60, bucket: 'water', station: stBev, tags: ['Vegan', 'Gluten-Free'], desc: 'Sealed natural mountain spring water served chilled or ambient.' },
    { cat: 'beverages', sub: 'water-packaged-drinks', name: 'Sparkling Mineral Water (330ml)', diet: 'VEGAN', spice: 'NONE', price: 120, bucket: 'water', station: stBev, tags: ['Vegan', 'Gluten-Free'], desc: 'Crisp carbonated mineral water served with a twist of lime.' },
    { cat: 'beverages', sub: 'water-packaged-drinks', name: 'Fresh Tender Coconut Water', diet: 'VEGAN', spice: 'NONE', price: 110, bucket: 'water', station: stBev, tags: ['Vegan', 'Gluten-Free'], desc: 'Pure chilled coconut water served naturally sweet.' },

    // Desserts & Ice Cream - extra Ice Cream & Frozen Desserts
    { cat: 'desserts-ice-cream', sub: 'ice-cream-frozen-desserts', name: 'Belgian Dark Chocolate Ice Cream', diet: 'VEG', spice: 'NONE', price: 160, bucket: 'ice-cream', station: stMain, tags: ['Gluten-Free'], desc: 'Two rich scoops of 70% dark chocolate gelato with cocoa nibs.', best: true },
    { cat: 'desserts-ice-cream', sub: 'ice-cream-frozen-desserts', name: 'Alphonso Mango Gelato Bowl', diet: 'VEG', spice: 'NONE', price: 165, bucket: 'ice-cream', station: stMain, tags: ['Gluten-Free'], desc: 'Silky tropical Alphonso mango Italian-style gelato.' },
    { cat: 'desserts-ice-cream', sub: 'ice-cream-frozen-desserts', name: 'Classic Vanilla Hot Fudge Sundae', diet: 'VEG', spice: 'NONE', price: 195, bucket: 'ice-cream', station: stMain, tags: ['Gluten-Free'], desc: 'Madagascar vanilla bean scoops drizzled with warm chocolate fudge and roasted nuts.', pop: true },

    // Bakery & Confectionery
    { cat: 'bakery-confectionery', sub: 'cakes-pastries', name: 'Belgian Chocolate Truffle Pastry', diet: 'EGG', spice: 'NONE', price: 175, bucket: 'bakery', station: stMain, tags: [], desc: 'Moist dark chocolate sponge layered with silky ganache.', best: true },
    { cat: 'bakery-confectionery', sub: 'cakes-pastries', name: 'Red Velvet Cream Cheese Slice', diet: 'EGG', spice: 'NONE', price: 190, bucket: 'bakery', station: stMain, tags: [], desc: 'Velvety crimson sponge frosted with whipped cream cheese.' },
    { cat: 'bakery-confectionery', sub: 'cakes-pastries', name: 'Blueberry Baked Cheesecake', diet: 'VEG', spice: 'NONE', price: 225, bucket: 'bakery', station: stMain, tags: [], desc: 'Creamy Philadelphia cheesecake topped with wild blueberry compote.', pop: true },
    { cat: 'bakery-confectionery', sub: 'bread-cookies', name: 'Flaky French Butter Croissant', diet: 'VEG', spice: 'NONE', price: 135, bucket: 'bakery', station: stMain, tags: [], desc: 'Laminated golden pastry baked fresh every morning with cultured butter.' },
    { cat: 'bakery-confectionery', sub: 'bread-cookies', name: 'Gooey Choco-Chip Cookies (4 pcs)', diet: 'VEG', spice: 'NONE', price: 145, bucket: 'bakery', station: stMain, tags: [], desc: 'Warm brown-butter cookies studded with dark chocolate chunks.' },
    { cat: 'bakery-confectionery', sub: 'bread-cookies', name: 'Garlic & Rosemary Focaccia Loaf', diet: 'VEGAN', spice: 'NONE', price: 160, bucket: 'bakery', station: stMain, tags: ['Vegan'], desc: 'Airy oven-baked Italian olive oil bread with sea salt and rosemary.' },

    // Waffles & Pancakes
    { cat: 'waffles-pancakes', name: 'Belgian Nutella & Banana Waffle', diet: 'VEG', spice: 'NONE', price: 245, bucket: 'waffles', station: stMain, tags: [], desc: 'Crisp golden waffle smothered in Nutella, sliced bananas and vanilla scoop.', best: true },
    { cat: 'waffles-pancakes', name: 'Strawberry Cream Crunch Waffle', diet: 'VEG', spice: 'NONE', price: 235, bucket: 'waffles', station: stMain, tags: [], desc: 'Fresh strawberries, whipped cream and berry coulis over warm waffle.' },
    { cat: 'waffles-pancakes', name: 'Classic Maple Butter Pancakes (3 pcs)', diet: 'EGG', spice: 'NONE', price: 220, bucket: 'waffles', station: stMain, tags: [], desc: 'Fluffy buttermilk pancake stack served with maple syrup and salted butter.', pop: true },
    { cat: 'waffles-pancakes', name: 'Lotus Biscoff Caramel Waffle', diet: 'VEG', spice: 'NONE', price: 260, bucket: 'waffles', station: stMain, tags: [], desc: 'Warm Belgian waffle drizzled with Biscoff spread and crushed spiced biscuits.' },
    { cat: 'waffles-pancakes', name: 'Dark Chocolate Chip Pancake Stack', diet: 'EGG', spice: 'NONE', price: 240, bucket: 'waffles', station: stMain, tags: [], desc: 'Pancakes loaded with semi-sweet chocolate chips and chocolate sauce.' },

    // Kids Special
    { cat: 'kids-special', name: 'Mini Margherita Smile Pizza', diet: 'VEG', spice: 'NONE', price: 190, bucket: 'kids', station: stMain, tags: [], desc: 'Kid-sized soft pizza crust with mild sweet tomato sauce and mozzarella.', best: true },
    { cat: 'kids-special', name: 'Crispy Chicken Popcorn Bowl', diet: 'NON_VEG', spice: 'NONE', price: 185, bucket: 'kids', station: stMain, tags: ['High-Protein'], desc: 'Bite-sized golden chicken popcorn served with mild tomato ketchup.', pop: true },
    { cat: 'kids-special', name: 'Creamy Kids Mac & Cheese', diet: 'VEG', spice: 'NONE', price: 180, bucket: 'kids', station: stMain, tags: [], desc: 'Smooth cheddar macaroni made mild and extra creamy for little ones.' },
    { cat: 'kids-special', name: 'Smiley Potato Pops & Dip', diet: 'VEGAN', spice: 'NONE', price: 135, bucket: 'kids', station: stMain, tags: ['Vegan'], desc: 'Crispy golden smiley potato bites with mild mayo dip.' },
    { cat: 'kids-special', name: 'Nutella Mini Pancakes (6 pcs)', diet: 'VEG', spice: 'NONE', price: 170, bucket: 'kids', station: stMain, tags: [], desc: 'Bite-sized fluffy pancakes with chocolate hazelnut drizzle and sprinkles.' },

    // Healthy & Diet Food
    { cat: 'healthy-diet-food', name: 'Grilled Chicken & Quinoa Power Bowl', diet: 'NON_VEG', spice: 'MILD', price: 360, bucket: 'healthy', station: stMain, tags: ['Gluten-Free', 'High-Protein'], desc: 'Herb-grilled chicken breast, organic quinoa, roasted broccoli, avocado and lemon dressing.', best: true },
    { cat: 'healthy-diet-food', name: 'Avocado & Chickpea Buddha Bowl', diet: 'VEGAN', spice: 'MILD', price: 310, bucket: 'healthy', station: stMain, tags: ['Vegan', 'Gluten-Free', 'High-Protein'], desc: 'Roasted spiced chickpeas, sweet potato, greens, avocado and tahini drizzle.' },
    { cat: 'healthy-diet-food', name: 'Herb-Grilled Paneer Protein Plate', diet: 'VEG', spice: 'MILD', price: 330, bucket: 'healthy', station: stTandoor, tags: ['Gluten-Free', 'Keto', 'High-Protein'], desc: '200g grilled cottage cheese steaks with sauteed greens and mint-yogurt dip.' },
    { cat: 'healthy-diet-food', name: 'Keto Cauliflower Rice Curry Bowl', diet: 'VEG', spice: 'MEDIUM', price: 325, bucket: 'healthy', station: stCurry, tags: ['Gluten-Free', 'Keto', 'Low-Carb'], desc: 'Low-carb cauliflower rice paired with rich spinach paneer curry.' },
    { cat: 'healthy-diet-food', name: 'Overnight Oats & Chia Berry Parfait', diet: 'VEGAN', spice: 'NONE', price: 215, bucket: 'healthy', station: stBev, tags: ['Vegan'], desc: 'Almond milk oats layered with chia pudding, blueberries and toasted almonds.' },

    // Chef's Special
    { cat: 'chefs-special', name: 'Smoked Lamb Galouti Kebab Platter', diet: 'NON_VEG', spice: 'MEDIUM', price: 495, bucket: 'chef-spec', station: stTandoor, tags: ['High-Protein'], desc: 'Melt-in-mouth saffron-smoked Lucknowi lamb kebabs served on ulte tawe ka paratha.', chef: true, best: true },
    { cat: 'chefs-special', name: 'Truffle Wild Mushroom Risotto', diet: 'VEG', spice: 'NONE', price: 460, bucket: 'chef-spec', station: stMain, tags: ['Gluten-Free'], desc: 'Creamy Arborio rice slow-cooked with porcini mushrooms, parmesan and white truffle oil.', chef: true },
    { cat: 'chefs-special', name: 'Charcoal Lamb Chops Masala', diet: 'NON_VEG', spice: 'SPICY', price: 540, bucket: 'chef-spec', station: stTandoor, tags: ['Gluten-Free', 'High-Protein', 'Keto'], desc: 'Double-cut tender lamb chops marinated in crushed spices and charred crisp.', chef: true },
    { cat: 'chefs-special', name: 'Slow-Braised Nalli Nihari', diet: 'NON_VEG', spice: 'MEDIUM', price: 520, bucket: 'chef-spec', station: stCurry, tags: ['Gluten-Free', 'High-Protein'], desc: 'Overnight slow-cooked lamb shank stew infused with rosewater and ginger.', chef: true },
    { cat: 'chefs-special', name: 'Saffron Pistachio Shahi Tukda', diet: 'VEG', spice: 'NONE', price: 245, bucket: 'chef-spec', station: stMain, tags: [], desc: 'Crisp ghee-fried brioche soaked in kesar rabri and crowned with edible silver leaf.', chef: true },

    // Seasonal Specials
    { cat: 'seasonal-specials', name: 'Winter Saffron Gajar Halwa Tart', diet: 'VEG', spice: 'NONE', price: 230, bucket: 'seasonal', station: stMain, tags: [], desc: 'Slow-roasted red carrot halwa baked inside a crisp almond shortcrust tart.', best: true },
    { cat: 'seasonal-specials', name: 'Fresh Strawberry Cream Pavlova', diet: 'EGG', spice: 'NONE', price: 260, bucket: 'seasonal', station: stMain, tags: ['Gluten-Free'], desc: 'Crisp meringue nest topped with chantilly cream and macerated Mahabaleshwar strawberries.' },
    { cat: 'seasonal-specials', name: 'Alphonso Mango Baked Cheesecake', diet: 'VEG', spice: 'NONE', price: 255, bucket: 'seasonal', station: stMain, tags: [], desc: 'Seasonal Ratnagiri Alphonso mango puree swirled through rich cheesecake.' },
    { cat: 'seasonal-specials', name: 'Kashmiri Kesar Phirni Earthen Pot', diet: 'VEG', spice: 'NONE', price: 175, bucket: 'seasonal', station: stMain, tags: ['Gluten-Free'], desc: 'Chilled ground-rice saffron pudding set in traditional kulhad pots.' },

    // Party & Family Packs
    { cat: 'party-family-packs', name: 'Grand Family Biryani Bucket (Serves 5)', diet: 'NON_VEG', spice: 'MEDIUM', price: 1190, bucket: 'party', station: stMain, tags: ['Gluten-Free', 'High-Protein'], desc: 'Generous dum chicken biryani pot with 5 boiled eggs, mirchi salan, raita & 4 gulab jamuns.', best: true },
    { cat: 'party-family-packs', name: 'Weekend Starter Feast Box (24 pcs)', diet: 'NON_VEG', spice: 'MEDIUM', price: 980, bucket: 'party', station: stTandoor, tags: ['High-Protein'], desc: 'Assorted Chicken Tikka, Paneer Tikka, Seekh Kebab & Hara Bhara Kebab with dips.' },
    { cat: 'party-family-packs', name: 'Family Veg Curry & Naan Combo (Serves 4)', diet: 'VEG', spice: 'MEDIUM', price: 950, bucket: 'party', station: stCurry, tags: [], desc: 'Paneer Butter Masala, Dal Makhani, Veg Biryani, 6 Garlic Naans & Raita.', pop: true },
    { cat: 'party-family-packs', name: 'House Party Pizza & Fries Trio', diet: 'VEG', spice: 'MILD', price: 890, bucket: 'party', station: stMain, tags: [], desc: '2 Large Pizzas of choice, Peri-Peri Fries & 4 Chilled Soft Drinks.' },
  ];

  const existingItems = await prisma.menuItem.findMany({
    where: { restaurantId: rest.id },
    select: { name: true },
  });
  const existingNames = new Set(existingItems.map((i) => i.name.toLowerCase()));

  let addedCount = 0;
  for (let i = 0; i < newDishes.length; i++) {
    const d = newDishes[i];
    if (existingNames.has(d.name.toLowerCase())) continue;
    existingNames.add(d.name.toLowerCase());

    const cat = cats[d.cat];
    const sub = d.sub ? subs[d.sub] : null;
    const img = nextPhoto(d.bucket);

    const created = await prisma.menuItem.create({
      data: {
        restaurantId: rest.id,
        categoryId: cat.id,
        subcategoryId: sub?.id || null,
        code: `NEW-${String(i + 1).padStart(3, '0')}`,
        name: d.name,
        description: d.desc,
        dietaryType: d.diet,
        spiceLevel: d.spice,
        basePrice: d.price,
        imageUrl: img,
        prepTimeMins: d.cat === 'beverages' ? 5 + (i % 5) : 12 + (i % 15),
        isAvailable: true,
        isBestSeller: Boolean(d.best),
        isPopular: Boolean(d.pop),
        isChefSpecial: Boolean(d.chef),
        isNewArrival: i % 4 === 0,
        isRecommended: i % 3 === 0,
        allergens: d.diet === 'VEGAN' ? [] : d.diet === 'EGG' ? ['Eggs', 'Dairy'] : ['Dairy'],
        dietaryTags: d.tags || [],
        sortOrder: 200 + i,
      },
    });

    await prisma.menuItemStationRoute.create({
      data: { menuItemId: created.id, stationId: d.station },
    });
    addedCount++;
  }

  console.log(`Seed complete! Parent categories: ${Object.keys(cats).length}, Subcategories: ${Object.keys(subs).length}, New dishes added: ${addedCount}`);
  await prisma.$disconnect();
}

main().catch(async (err) => {
  console.error(err);
  await prisma.$disconnect();
  process.exit(1);
});
