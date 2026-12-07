import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { prisma } from '../src/config/prisma.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REAL_DISH_DIR = path.resolve(__dirname, '../../frontend/public/dishes/real');

const TARGET_PER_CATEGORY = 105;

function getRealFilesByPrefix() {
  const map = new Map();
  if (!fs.existsSync(REAL_DISH_DIR)) return map;
  for (const file of fs.readdirSync(REAL_DISH_DIR)) {
    const m = file.match(/^(.+?)-\d+\.(jpg|jpeg|png|webp)$/i);
    if (!m) continue;
    const key = m[1];
    if (!map.has(key)) map.set(key, []);
    map.get(key).push(`/dishes/real/${file}`);
  }
  return map;
}

const POOL_BY_TYPE = {
  starters: {
    prefixes: [
      'Smoky', 'Tandoori', 'Crispy', 'Achari', 'Malai', 'Peshawari', 'Afghani',
      'Peri-Peri', 'Herb-Crusted', 'Garlic', 'Pepper', 'Chatpata', 'Saffron',
      'Kashmiri', 'Amritsari', 'Lahori', 'Rajasthani', 'Mughlai', 'Chilli', 'Roasted', 'Charcoal',
    ],
    bases: [
      { name: 'Paneer Tikka', hi: 'पनीर टिक्का', diet: 'VEG', spice: 'MEDIUM', bucket: 'paneer-tikka', img: '/dishes/real/paneer-tikka-01.jpg', allergens: ['Dairy'], tags: ['Gluten-Free', 'High-Protein'] },
      { name: 'Chicken Tikka', hi: 'चिकन टिक्का', diet: 'NON_VEG', spice: 'SPICY', bucket: 'chicken-tikka', img: '/dishes/real/chicken-tikka-01.jpg', allergens: ['Dairy'], tags: ['Gluten-Free', 'Keto', 'High-Protein'] },
      { name: 'Mushroom Skewers', hi: 'मशरूम कबाब', diet: 'VEGAN', spice: 'MEDIUM', bucket: 'mushroom', img: '/dishes/real/mushroom-01.jpg', allergens: [], tags: ['Vegan', 'Gluten-Free'] },
      { name: 'Crispy Corn Bites', hi: 'क्रिस्पी कॉर्न', diet: 'VEGAN', spice: 'MILD', bucket: 'corn', img: '/dishes/real/corn-01.jpg', allergens: [], tags: ['Vegan'] },
      { name: 'Seekh Kebab', hi: 'सीख कबाब', diet: 'NON_VEG', spice: 'SPICY', bucket: 'seekh-kebab', img: '/dishes/real/seekh-kebab-01.jpg', allergens: [], tags: ['Gluten-Free', 'High-Protein'] },
      { name: 'Hara Bhara Kebab', hi: 'हरा भरा कबाब', diet: 'VEG', spice: 'MILD', bucket: 'hara-bhara', img: '/dishes/real/hara-bhara-01.jpg', allergens: ['Dairy'], tags: ['High-Protein'] },
    ],
    stationCode: 'TANDOOR',
    minPrice: 180,
    maxPrice: 440,
  },
  curries: {
    prefixes: [
      'Royal', 'Shahi', 'Kadhai', 'Handi', 'Kolhapuri', 'Dhaba', 'Awadhi',
      'Hyderabadi', 'Lucknowi', 'Home-Style', 'Butter', 'Makhani', 'Lababdar',
      'Rogan', 'Korma', 'Vindaloo', 'Chettinad', 'Malabar', 'Punjabi', 'Nizami', 'Creamy',
    ],
    bases: [
      { name: 'Paneer Masala', hi: 'पनीर मसाला', diet: 'VEG', spice: 'MEDIUM', bucket: 'paneer-curry', img: '/dishes/real/paneer-curry-01.jpg', allergens: ['Dairy', 'Nuts'], tags: ['Gluten-Free'] },
      { name: 'Dal Tadka', hi: 'दाल तड़का', diet: 'VEGAN', spice: 'MILD', bucket: 'dal-tadka', img: '/dishes/real/dal-tadka-01.jpg', allergens: [], tags: ['Vegan', 'Gluten-Free'] },
      { name: 'Chicken Curry', hi: 'चिकन करी', diet: 'NON_VEG', spice: 'SPICY', bucket: 'chicken-curry', img: '/dishes/real/chicken-curry-01.jpg', allergens: ['Dairy'], tags: ['Gluten-Free', 'High-Protein'] },
      { name: 'Mutton Masala', hi: 'मटन मसाला', diet: 'NON_VEG', spice: 'SPICY', bucket: 'mutton-curry', img: '/dishes/real/mutton-curry-01.jpg', allergens: ['Nuts'], tags: ['Gluten-Free', 'Keto'] },
      { name: 'Chana Masala', hi: 'चना मसाला', diet: 'VEGAN', spice: 'MEDIUM', bucket: 'chana-masala', img: '/dishes/real/chana-masala-01.jpg', allergens: [], tags: ['Vegan', 'High-Protein'] },
      { name: 'Egg Curry', hi: 'अंडा करी', diet: 'EGG', spice: 'MEDIUM', bucket: 'egg-curry', img: '/dishes/real/egg-curry-01.jpg', allergens: ['Eggs'], tags: ['Gluten-Free', 'High-Protein'] },
    ],
    stationCode: 'CURRY',
    minPrice: 220,
    maxPrice: 540,
  },
  breads: {
    prefixes: [
      'Hyderabadi', 'Lucknowi', 'Dum', 'Zafrani', 'Awadhi', 'Subz', 'Kashmiri',
      'Garlic', 'Butter', 'Truffle', 'Chilli', 'Cheese', 'Laccha', 'Tandoori',
      'Saffron', 'Malabar', 'Korma', 'Amritsari', 'Herb', 'Ghee', 'Masala',
    ],
    bases: [
      { name: 'Veg Biryani', hi: 'वेज बिरयानी', diet: 'VEG', spice: 'MEDIUM', bucket: 'veg-biryani', img: '/dishes/real/veg-biryani-01.jpg', allergens: ['Dairy', 'Nuts'], tags: ['Gluten-Free'] },
      { name: 'Chicken Biryani', hi: 'चिकन बिरयानी', diet: 'NON_VEG', spice: 'SPICY', bucket: 'chicken-biryani', img: '/dishes/real/chicken-biryani-01.jpg', allergens: ['Dairy'], tags: ['Gluten-Free', 'High-Protein'] },
      { name: 'Egg Biryani', hi: 'एग बिरयानी', diet: 'EGG', spice: 'MEDIUM', bucket: 'egg-biryani', img: '/dishes/real/egg-biryani-01.jpg', allergens: ['Eggs', 'Dairy'], tags: ['Gluten-Free'] },
      { name: 'Jeera Pulao', hi: 'जीरा पुलाव', diet: 'VEGAN', spice: 'MILD', bucket: 'pulao', img: '/dishes/real/pulao-01.jpg', allergens: [], tags: ['Vegan', 'Gluten-Free'] },
      { name: 'Naan Bread', hi: 'नान रोटी', diet: 'VEG', spice: 'NONE', bucket: 'naan', img: '/dishes/real/naan-01.jpg', allergens: ['Gluten', 'Dairy'], tags: [] },
      { name: 'Kulcha Platter', hi: 'कुलचा', diet: 'VEG', spice: 'MILD', bucket: 'kulcha', img: '/dishes/real/kulcha-01.jpg', allergens: ['Gluten', 'Dairy'], tags: [] },
    ],
    stationCode: 'MAIN',
    minPrice: 70,
    maxPrice: 460,
  },
  beverages: {
    prefixes: [
      'Chilled', 'Iced', 'Spiced', 'Sparkling', 'Classic', 'Mint', 'Alphonso',
      'Rose', 'Saffron', 'Cardamom', 'Ginger', 'Blueberry', 'Strawberry', 'Peach',
      'Watermelon', 'Pomegranate', 'Kokum', 'Masala', 'Cold-Pressed', 'Virgin', 'Creamy',
    ],
    bases: [
      { name: 'Lassi', hi: 'लस्सी', diet: 'VEG', spice: 'NONE', bucket: 'lassi', img: '/dishes/real/lassi-01.jpg', allergens: ['Dairy'], tags: ['Gluten-Free'] },
      { name: 'Mojito Cooler', hi: 'मोजिटो', diet: 'VEGAN', spice: 'NONE', bucket: 'mojito', img: '/dishes/real/mojito-01.jpg', allergens: [], tags: ['Vegan', 'Gluten-Free'] },
      { name: 'Iced Tea', hi: 'आइस्ड टी', diet: 'VEGAN', spice: 'NONE', bucket: 'iced-tea', img: '/dishes/real/iced-tea-01.jpg', allergens: [], tags: ['Vegan', 'Gluten-Free'] },
      { name: 'Cold Coffee', hi: 'कोल्ड कॉफी', diet: 'VEG', spice: 'NONE', bucket: 'cold-coffee', img: '/dishes/real/cold-coffee-01.jpg', allergens: ['Dairy'], tags: ['Gluten-Free'] },
      { name: 'Milkshake', hi: 'मिल्कशेक', diet: 'VEG', spice: 'NONE', bucket: 'milkshake', img: '/dishes/real/milkshake-01.jpg', allergens: ['Dairy', 'Nuts'], tags: ['Gluten-Free'] },
      { name: 'Nimbu Pani', hi: 'नींबू पानी', diet: 'VEGAN', spice: 'MILD', bucket: 'nimbu-pani', img: '/dishes/real/nimbu-pani-01.jpg', allergens: [], tags: ['Vegan', 'Gluten-Free'] },
    ],
    stationCode: 'BEV',
    minPrice: 90,
    maxPrice: 240,
  },
  desserts: {
    prefixes: [
      'Warm', 'Royal', 'Saffron', 'Pistachio', 'Cardamom', 'Rosewater', 'Caramel',
      'Belgian', 'Roasted', 'Chilled', 'Shahi', 'Gulkand', 'Mango', 'Kesar',
      'Rabri', 'Hazelnut', 'Almond', 'Honey', 'Vanilla', 'Molten', 'Classic',
    ],
    bases: [
      { name: 'Gulab Jamun', hi: 'गुलाब जामुन', diet: 'VEG', spice: 'NONE', bucket: 'gulab-jamun', img: '/dishes/real/gulab-jamun-01.jpg', allergens: ['Dairy', 'Gluten'], tags: [] },
      { name: 'Rasmalai', hi: 'रसमलाई', diet: 'VEG', spice: 'NONE', bucket: 'rasmalai', img: '/dishes/real/rasmalai-01.jpg', allergens: ['Dairy', 'Nuts'], tags: ['Gluten-Free'] },
      { name: 'Kulfi', hi: 'कुल्फी', diet: 'VEG', spice: 'NONE', bucket: 'kulfi', img: '/dishes/real/kulfi-01.jpg', allergens: ['Dairy', 'Nuts'], tags: ['Gluten-Free'] },
      { name: 'Halwa Bowl', hi: 'हलवा', diet: 'VEG', spice: 'NONE', bucket: 'halwa', img: '/dishes/real/halwa-01.jpg', allergens: ['Dairy', 'Nuts'], tags: [] },
      { name: 'Brownie Sundae', hi: 'ब्राउनी संडे', diet: 'EGG', spice: 'NONE', bucket: 'brownie', img: '/dishes/real/brownie-01.jpg', allergens: ['Dairy', 'Gluten', 'Eggs'], tags: [] },
      { name: 'Fruit Sorbet', hi: 'फ्रूट सॉर्बे', diet: 'VEGAN', spice: 'NONE', bucket: 'sorbet', img: '/dishes/real/sorbet-01.jpg', allergens: [], tags: ['Vegan', 'Gluten-Free'] },
    ],
    stationCode: 'MAIN',
    minPrice: 110,
    maxPrice: 320,
  },
};

function pickPool(categoryName) {
  const lower = categoryName.toLowerCase();
  if (lower.includes('starter') || lower.includes('tandoor') || lower.includes('snack')) return POOL_BY_TYPE.starters;
  if (lower.includes('curr') || lower.includes('main')) return POOL_BY_TYPE.curries;
  if (lower.includes('biryani') || lower.includes('bread') || lower.includes('rice') || lower.includes('roti')) return POOL_BY_TYPE.breads;
  if (lower.includes('bev') || lower.includes('drink') || lower.includes('juice') || lower.includes('coffee') || lower.includes('tea')) return POOL_BY_TYPE.beverages;
  if (lower.includes('dessert') || lower.includes('sweet') || lower.includes('ice')) return POOL_BY_TYPE.desserts;
  return POOL_BY_TYPE.curries;
}

async function main() {
  const realFilesByBucket = getRealFilesByPrefix();
  const restaurants = await prisma.restaurant.findMany({
    include: {
      menuCategories: { where: { parentId: null } },
      kitchenStations: true,
    },
  });

  for (const rest of restaurants) {
    const stationsByCode = new Map(rest.kitchenStations.map((s) => [s.code, s.id]));
    const fallbackStationId = rest.kitchenStations[0]?.id;

    for (const cat of rest.menuCategories) {
      const existingItems = await prisma.menuItem.findMany({
        where: { restaurantId: rest.id, categoryId: cat.id },
        select: { name: true },
      });
      const existingNames = new Set(existingItems.map((i) => i.name.toLowerCase()));
      let currentCount = existingItems.length;

      if (currentCount >= TARGET_PER_CATEGORY) {
        console.log(`[${rest.name}] ${cat.name}: already has ${currentCount} items`);
        continue;
      }

      const pool = pickPool(cat.name);
      const stationId = stationsByCode.get(pool.stationCode) || fallbackStationId;
      const toCreate = [];
      let comboIdx = 0;

      for (const prefix of pool.prefixes) {
        for (const base of pool.bases) {
          if (currentCount + toCreate.length >= TARGET_PER_CATEGORY) break;
          const dishName = `${prefix} ${base.name}`;
          if (existingNames.has(dishName.toLowerCase())) continue;

          existingNames.add(dishName.toLowerCase());
          comboIdx++;
          const priceStep = ((comboIdx * 17) % (pool.maxPrice - pool.minPrice)) + pool.minPrice;
          const roundedPrice = Math.round(priceStep / 5) * 5;
          const bucketPhotos = realFilesByBucket.get(base.bucket);
          const itemImage =
            bucketPhotos && bucketPhotos.length > 0
              ? bucketPhotos[comboIdx % bucketPhotos.length]
              : base.img;

          toCreate.push({
            restaurantId: rest.id,
            categoryId: cat.id,
            code: `C${cat.id}-${String(currentCount + toCreate.length + 1).padStart(3, '0')}`,
            name: dishName,
            nameHi: `${prefix} ${base.hi}`,
            description: `Chef-crafted ${dishName.toLowerCase()} prepared fresh with signature spices and authentic ingredients.`,
            dietaryType: base.diet,
            spiceLevel: base.spice,
            basePrice: roundedPrice,
            imageUrl: itemImage,
            prepTimeMins: 8 + (comboIdx % 18),
            isAvailable: true,
            isBestSeller: comboIdx % 7 === 0,
            isPopular: comboIdx % 5 === 0,
            isNewArrival: comboIdx % 9 === 0,
            isRecommended: comboIdx % 6 === 0,
            isChefSpecial: comboIdx % 11 === 0,
            allergens: base.allergens,
            dietaryTags: base.tags,
            sortOrder: currentCount + toCreate.length + 1,
          });
        }
        if (currentCount + toCreate.length >= TARGET_PER_CATEGORY) break;
      }

      if (toCreate.length > 0) {
        await prisma.menuItem.createMany({ data: toCreate });

        if (stationId) {
          const newlyInserted = await prisma.menuItem.findMany({
            where: {
              restaurantId: rest.id,
              categoryId: cat.id,
              code: { in: toCreate.map((x) => x.code) },
            },
            select: { id: true },
          });
          await prisma.menuItemStationRoute.createMany({
            data: newlyInserted.map((it) => ({ menuItemId: it.id, stationId })),
            skipDuplicates: true,
          });
        }
      }

      const finalCount = await prisma.menuItem.count({
        where: { restaurantId: rest.id, categoryId: cat.id },
      });
      console.log(`[${rest.name}] ${cat.name}: now has ${finalCount} items`);
    }
  }
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
