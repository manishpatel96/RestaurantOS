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
  /logo|icon|map|flag|chart|diagram|symbol|badge|coat|seal|building|street|exterior|storefront|sign|menu|poster|cover|book|packet|label|portrait|person|wikimedia|wiki|stamp|coin|emblem|collage_of_maps/i;

const BUCKETS = [
  { key: 'butter-chicken', match: (n) => n.includes('butter chicken'), queries: ['Butter Chicken', 'Chicken Makhani'] },
  { key: 'dal-makhani', match: (n) => n.includes('dal makhani'), queries: ['Dal Makhani'] },
  { key: 'mango-lassi', match: (n) => n.includes('mango lassi'), queries: ['Mango Lassi'] },
  { key: 'paneer-tikka', match: (n) => n.includes('paneer tikka'), queries: ['Paneer Tikka', 'Tandoori Paneer'] },
  { key: 'chicken-tikka', match: (n) => n.includes('chicken tikka') || n.includes('chicken tandoori'), queries: ['Chicken Tikka', 'Tandoori Chicken'] },
  { key: 'burger', match: (n) => n.includes('burger'), queries: ['Gourmet Burger', 'Mushroom Burger', 'Veggie Burger'] },
  { key: 'mushroom', match: (n) => n.includes('mushroom'), queries: ['Mushroom Tikka', 'Grilled Mushrooms', 'Garlic Mushrooms', 'Stuffed Mushrooms'] },
  { key: 'corn', match: (n) => n.includes('corn'), queries: ['Crispy Corn', 'Masala Corn', 'Roasted Corn cob', 'Sweet corn fritters'] },
  { key: 'hara-bhara', match: (n) => n.includes('hara bhara'), queries: ['Hara Bhara Kabab', 'Vegetable Cutlet', 'Aloo Tikki', 'Spinach Cutlet'] },
  { key: 'seekh-kebab', match: (n) => n.includes('seekh') || n.includes('kebab'), queries: ['Seekh Kebab', 'Mutton Seekh Kabab', 'Chicken Seekh Kebab'] },
  { key: 'veg-biryani', match: (n) => n.includes('veg') && n.includes('biryani'), queries: ['Vegetable Biryani', 'Veg Dum Biryani', 'Hyderabadi Biryani'] },
  { key: 'chicken-biryani', match: (n) => n.includes('chicken') && n.includes('biryani'), queries: ['Chicken Biryani', 'Hyderabadi Chicken Biryani', 'Chicken Dum Biryani'] },
  { key: 'egg-biryani', match: (n) => n.includes('egg') && n.includes('biryani'), queries: ['Egg Biryani', 'Anda Biryani', 'Biryani Indian rice'] },
  { key: 'pulao', match: (n) => n.includes('pulao'), queries: ['Jeera Rice', 'Vegetable Pulao', 'Kashmiri Pulao', 'Matar Pulao'] },
  { key: 'naan', match: (n) => n.includes('naan'), queries: ['Garlic Naan', 'Butter Naan', 'Tandoori Naan', 'Cheese Naan'] },
  { key: 'kulcha', match: (n) => n.includes('kulcha'), queries: ['Amritsari Kulcha', 'Paneer Kulcha', 'Tandoori Roti', 'Stuffed Kulcha'] },
  { key: 'paneer-curry', match: (n) => n.includes('paneer'), queries: ['Paneer Butter Masala', 'Kadai Paneer', 'Shahi Paneer', 'Matar Paneer', 'Palak Paneer'] },
  { key: 'dal-tadka', match: (n) => n.includes('dal'), queries: ['Dal Tadka', 'Dal Fry', 'Yellow Dal curry', 'Indian Lentil Soup'] },
  { key: 'chicken-curry', match: (n) => n.includes('chicken'), queries: ['Indian Chicken Curry', 'Chicken Korma', 'Chicken Vindaloo', 'Kadai Chicken', 'Chicken Chettinad'] },
  { key: 'mutton-curry', match: (n) => n.includes('mutton'), queries: ['Mutton Rogan Josh', 'Mutton Curry', 'Lamb Curry Indian', 'Mutton Korma'] },
  { key: 'chana-masala', match: (n) => n.includes('chana'), queries: ['Chana Masala', 'Chole masala', 'Chickpea Curry', 'Pindi Chana'] },
  { key: 'egg-curry', match: (n) => n.includes('egg'), queries: ['Egg Curry Indian', 'Masala Egg Curry', 'Anda Curry'] },
  { key: 'lassi', match: (n) => n.includes('lassi'), queries: ['Sweet Lassi drink', 'Rose Lassi', 'Punjabi Lassi', 'Fruit Lassi'] },
  { key: 'mojito', match: (n) => n.includes('mojito'), queries: ['Mint Mojito cocktail', 'Virgin Mojito', 'Strawberry Mojito', 'Watermelon Mojito'] },
  { key: 'iced-tea', match: (n) => n.includes('iced tea'), queries: ['Iced Tea glass', 'Lemon Iced Tea', 'Peach Iced Tea', 'Mint Iced Tea'] },
  { key: 'cold-coffee', match: (n) => n.includes('cold coffee'), queries: ['Cold Coffee glass', 'Iced Coffee latte', 'Iced Mocha', 'Coffee Frappe'] },
  { key: 'milkshake', match: (n) => n.includes('milkshake'), queries: ['Chocolate Milkshake', 'Strawberry Milkshake', 'Mango Milkshake', 'Vanilla Milkshake'] },
  { key: 'nimbu-pani', match: (n) => n.includes('nimbu') || n.includes('lime'), queries: ['Nimbu Pani', 'Fresh Lime Soda', 'Mint Lemonade glass', 'Watermelon Lemonade'] },
  { key: 'gulab-jamun', match: (n) => n.includes('gulab jamun'), queries: ['Gulab Jamun', 'Kala Jamun sweet'] },
  { key: 'rasmalai', match: (n) => n.includes('rasmalai'), queries: ['Rasmalai', 'Rasgulla Indian sweet', 'Kesar Rasmalai'] },
  { key: 'kulfi', match: (n) => n.includes('kulfi'), queries: ['Kulfi ice cream', 'Malai Kulfi', 'Mango Kulfi', 'Pistachio Kulfi'] },
  { key: 'halwa', match: (n) => n.includes('halwa'), queries: ['Gajar Ka Halwa', 'Moong Dal Halwa', 'Sooji Halwa', 'Indian Halwa'] },
  { key: 'brownie', match: (n) => n.includes('brownie'), queries: ['Brownie with ice cream', 'Chocolate Brownie', 'Hot Fudge Brownie'] },
  { key: 'sorbet', match: (n) => n.includes('sorbet'), queries: ['Fruit Sorbet', 'Mango Sorbet', 'Berry Sorbet', 'Lemon Sorbet'] },
  { key: 'fallback', match: () => true, queries: ['Indian Thali food', 'North Indian Cuisine'] },
];

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function searchWikimedia(query) {
  const url =
    'https://commons.wikimedia.org/w/api.php?action=query&generator=search' +
    `&gsrsearch=${encodeURIComponent(query + ' filetype:bitmap')}` +
    '&gsrnamespace=6&gsrlimit=25&prop=imageinfo&iiprop=url|mime|size&iiurlwidth=480&format=json';

  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const res = await fetch(url, { headers: HEADERS });
      if (res.status === 429) {
        await sleep(1500 * (attempt + 1));
        continue;
      }
      if (!res.ok) return [];
      const data = await res.json();
      const pages = Object.values(data.query?.pages || {});
      const out = [];
      for (const p of pages) {
        const info = p.imageinfo?.[0];
        if (!info || !info.thumburl) continue;
        if (info.mime !== 'image/jpeg' && info.mime !== 'image/png') continue;
        if (BAD_TITLE_RE.test(p.title || '')) continue;
        const w = info.thumbwidth || info.width || 0;
        const h = info.thumbheight || info.height || 0;
        if (w < 200 || h < 140) continue;
        const ratio = w / h;
        if (ratio > 2.8 || ratio < 0.45) continue;
        out.push({
          title: (p.title || '').replace(/^File:/i, '').toLowerCase(),
          url: info.thumburl,
          ext: info.mime === 'image/png' ? '.png' : '.jpg',
        });
      }
      return out;
    } catch {
      await sleep(600);
    }
  }
  return [];
}

async function downloadFile(url, destPath) {
  if (fs.existsSync(destPath) && fs.statSync(destPath).size > 2000) {
    return true;
  }
  for (let attempt = 0; attempt < 4; attempt++) {
    try {
      const res = await fetch(url, { headers: HEADERS });
      if (res.status === 429) {
        await sleep(1500 * (attempt + 1));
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

async function runPool(items, concurrency, fn) {
  let idx = 0;
  async function worker() {
    while (idx < items.length) {
      const current = idx++;
      await fn(items[current], current);
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, items.length || 1) }, worker));
}

function getBucket(dishName) {
  const lower = dishName.toLowerCase();
  return BUCKETS.find((b) => b.match(lower)) || BUCKETS[BUCKETS.length - 1];
}

function scorePhotoForDish(photoTitle, dishName) {
  const words = dishName
    .toLowerCase()
    .split(/[^a-z]+/)
    .filter((w) => w.length >= 3);
  let score = 0;
  for (const w of words) {
    if (photoTitle.includes(w)) score += 2;
  }
  return score;
}

async function main() {
  fs.mkdirSync(REAL_DIR, { recursive: true });

  const items = await prisma.menuItem.findMany({
    orderBy: [{ restaurantId: 'asc' }, { categoryId: 'asc' }, { id: 'asc' }],
    select: { id: true, name: true, categoryId: true, restaurantId: true },
  });

  // Group items by bucket
  const itemsByBucket = new Map();
  for (const item of items) {
    const b = getBucket(item.name);
    if (!itemsByBucket.has(b.key)) itemsByBucket.set(b.key, []);
    itemsByBucket.get(b.key).push(item);
  }

  const bucketFiles = new Map();

  for (const bucket of BUCKETS) {
    const bucketItems = itemsByBucket.get(bucket.key) || [];
    if (bucketItems.length === 0) continue;

    const needed = Math.min(Math.max(bucketItems.length + 2, 12), 26);
    const seenUrls = new Set();
    const candidates = [];

    for (const q of bucket.queries) {
      const results = await searchWikimedia(q);
      for (const r of results) {
        if (!seenUrls.has(r.url)) {
          seenUrls.add(r.url);
          candidates.push(r);
        }
      }
      if (candidates.length >= needed + 10) break;
      await sleep(150);
    }

    const toDownload = candidates.slice(0, needed);
    const saved = [];

    await runPool(toDownload, 4, async (cand, idx) => {
      const fileName = `${bucket.key}-${String(idx + 1).padStart(2, '0')}${cand.ext}`;
      const absPath = path.join(REAL_DIR, fileName);
      const ok = await downloadFile(cand.url, absPath);
      if (ok) {
        saved.push({
          title: cand.title,
          webPath: `/dishes/real/${fileName}`,
        });
      }
    });

    bucketFiles.set(bucket.key, saved);
    console.log(`[${bucket.key}] items=${bucketItems.length} downloaded=${saved.length}`);
  }

  // Track usage count per photo so items inside the same bucket rotate smoothly without duplicates when possible
  const globalUsage = new Map();

  const flagshipKeep = new Map([
    ['paneer tikka', '/dishes/paneer-tikka.jpg'],
    ['chicken tandoori', '/dishes/chicken-tandoori.jpg'],
    ['veg dum biryani', '/dishes/biryani-naan.jpg'],
  ]);

  let updatedItems = 0;
  for (const item of items) {
    const exactFlagship = flagshipKeep.get(item.name.toLowerCase());
    if (exactFlagship) {
      await prisma.menuItem.update({
        where: { id: item.id },
        data: { imageUrl: exactFlagship },
      });
      updatedItems++;
      continue;
    }

    const bucket = getBucket(item.name);
    let pool = bucketFiles.get(bucket.key);
    if (!pool || pool.length === 0) {
      pool = bucketFiles.get('fallback') || [{ title: 'fallback', webPath: '/dishes/paneer-tikka.jpg' }];
    }

    // Prefer least-used real photo with highest keyword match for this dish name
    let chosen = pool[0];
    let bestRank = -Infinity;
    for (const candidate of pool) {
      const uses = globalUsage.get(candidate.webPath) || 0;
      const keywordBoost = scorePhotoForDish(candidate.title, item.name);
      const rank = keywordBoost * 2 - uses * 100;
      if (rank > bestRank) {
        bestRank = rank;
        chosen = candidate;
      }
    }

    globalUsage.set(chosen.webPath, (globalUsage.get(chosen.webPath) || 0) + 1);
    await prisma.menuItem.update({
      where: { id: item.id },
      data: { imageUrl: chosen.webPath },
    });
    updatedItems++;
  }

  // Update category images to real food photos too (no SVGs!)
  const categories = await prisma.menuCategory.findMany({ select: { id: true, name: true } });
  const pickFirst = (key, fallback) => bucketFiles.get(key)?.[0]?.webPath || fallback;
  for (const cat of categories) {
    const lower = cat.name.toLowerCase();
    let img = '/dishes/paneer-tikka.jpg';
    if (lower.includes('curr') || lower.includes('main')) img = pickFirst('paneer-curry', '/dishes/paneer-tikka.jpg');
    else if (lower.includes('biryani') || lower.includes('bread')) img = '/dishes/biryani-naan.jpg';
    else if (lower.includes('bev') || lower.includes('drink')) img = pickFirst('mango-lassi', pickFirst('mojito', '/dishes/paneer-tikka.jpg'));
    else if (lower.includes('dessert') || lower.includes('sweet')) img = pickFirst('gulab-jamun', '/dishes/paneer-tikka.jpg');
    else if (lower.includes('burger')) img = pickFirst('burger', '/dishes/paneer-tikka.jpg');
    await prisma.menuCategory.update({ where: { id: cat.id }, data: { image: img } });
  }

  console.log(`Updated ${updatedItems} menu items and ${categories.length} categories with real food photography!`);
  await prisma.$disconnect();
}

main().catch(async (err) => {
  console.error(err);
  await prisma.$disconnect();
  process.exit(1);
});
