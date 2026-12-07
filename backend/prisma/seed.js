import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { prisma } from '../src/config/prisma.js';
import { ALL_PERMISSIONS, ROLE_TEMPLATES } from '../src/config/permissions.js';

async function main() {
  console.log('Seeding RestaurantOS MySQL database...');

  const existingSuper = await prisma.user.findUnique({
    where: { email: 'superadmin@restaurantos.io' },
  });
  if (existingSuper) {
    console.log('Database already seeded. Skipping duplicate seed.');
    return;
  }

  // 1. Seed Global Permissions
  for (const perm of ALL_PERMISSIONS) {
    await prisma.permission.upsert({
      where: { code: perm.code },
      update: {},
      create: perm,
    });
  }
  const allPerms = await prisma.permission.findMany();
  const permByCode = new Map(allPerms.map((p) => [p.code, p.id]));

  // 2. Seed Subscription Plans
  const starterPlan = await prisma.subscriptionPlan.create({
    data: {
      code: 'STARTER',
      name: 'Starter Bistro',
      description: 'Single-branch POS, QR menu, and KDS',
      price: 1999,
      cycle: 'MONTHLY',
      maxBranches: 1,
      maxStaff: 10,
      features: ['1 Branch', 'QR Ordering', 'Live KDS', 'GST Billing'],
    },
  });

  const growthPlan = await prisma.subscriptionPlan.create({
    data: {
      code: 'GROWTH',
      name: 'Growth Multi-Branch',
      description: 'Multi-branch operations, inventory & recipe deduction, analytics',
      price: 4999,
      cycle: 'MONTHLY',
      maxBranches: 5,
      maxStaff: 50,
      features: ['Up to 5 Branches', 'Inventory & Recipes', 'Split Billing', 'Analytics'],
    },
  });

  const enterprisePlan = await prisma.subscriptionPlan.create({
    data: {
      code: 'ENTERPRISE',
      name: 'Enterprise Chain',
      description: 'Unlimited branches, priority support & custom integrations',
      price: 11999,
      cycle: 'MONTHLY',
      maxBranches: 100,
      maxStaff: 500,
      features: ['Unlimited Branches', 'Custom SLA', 'Full API Access', 'Dedicated Onboarding'],
    },
  });

  await prisma.globalSetting.createMany({
    data: [
      { key: 'platform_name', value: 'RestaurantOS SaaS', description: 'Platform display name' },
      { key: 'default_trial_days', value: '14', description: 'Free trial length for new restaurants' },
      { key: 'support_email', value: 'support@restaurantos.io', description: 'Platform support email' },
    ],
  });

  // 3. Super Admin
  const adminHash = await bcrypt.hash('Admin@123', 10);
  const demoHash = await bcrypt.hash('Demo@123', 10);

  await prisma.user.create({
    data: {
      email: 'superadmin@restaurantos.io',
      fullName: 'Platform Super Admin',
      phone: '+91 9800000001',
      passwordHash: adminHash,
      isSuperAdmin: true,
    },
  });

  // Helper to create roles for a restaurant
  async function createRolesForRestaurant(restaurantId) {
    const roleMap = new Map();
    for (const tpl of ROLE_TEMPLATES) {
      const role = await prisma.role.create({
        data: {
          restaurantId,
          code: tpl.code,
          name: tpl.name,
          description: tpl.description,
          isSystem: true,
        },
      });
      const rpData = tpl.permissions
        .map((c) => permByCode.get(c))
        .filter(Boolean)
        .map((permissionId) => ({ roleId: role.id, permissionId }));
      await prisma.rolePermission.createMany({ data: rpData });
      roleMap.set(tpl.code, role);
    }
    return roleMap;
  }

  // =========================================================
  // TENANT 1: SPICE GARDEN
  // =========================================================
  const spiceGarden = await prisma.restaurant.create({
    data: {
      name: 'Spice Garden',
      slug: 'spice-garden',
      email: 'contact@spicegarden.in',
      phone: '+91 8041234567',
      address: '100 Feet Road, Indiranagar, Bengaluru 560038',
      gstNumber: '29AABCS1429B1Z5',
      currency: 'INR',
      currencySymbol: '₹',
      defaultLocale: 'en',
      status: 'ACTIVE',
    },
  });

  const subEnds = new Date();
  subEnds.setMonth(subEnds.getMonth() + 6);
  await prisma.restaurantSubscription.create({
    data: {
      restaurantId: spiceGarden.id,
      planId: growthPlan.id,
      status: 'ACTIVE',
      endsAt: subEnds,
      amountPaid: 4999,
    },
  });

  const sgBranch1 = await prisma.branch.create({
    data: {
      restaurantId: spiceGarden.id,
      code: 'IND',
      name: 'Indiranagar Flagship',
      address: '100 Feet Road, Indiranagar, Bengaluru',
      phone: '+91 8041234567',
      email: 'indiranagar@spicegarden.in',
      isMain: true,
    },
  });

  const sgBranch2 = await prisma.branch.create({
    data: {
      restaurantId: spiceGarden.id,
      code: 'KOR',
      name: 'Koramangala Express',
      address: '80 Feet Road, 4th Block, Koramangala, Bengaluru',
      phone: '+91 8041239999',
      email: 'koramangala@spicegarden.in',
      isMain: false,
    },
  });

  const sgRoles = await createRolesForRestaurant(spiceGarden.id);

  const sgUsers = [
    { email: 'owner@spicegarden.in', fullName: 'Aarav Sharma', role: 'RESTAURANT_OWNER', branches: [sgBranch1.id, sgBranch2.id] },
    { email: 'admin@spicegarden.in', fullName: 'Priya Nair', role: 'RESTAURANT_ADMIN', branches: [sgBranch1.id, sgBranch2.id] },
    { email: 'manager@spicegarden.in', fullName: 'Rohan Verma', role: 'BRANCH_MANAGER', branches: [sgBranch1.id] },
    { email: 'cashier@spicegarden.in', fullName: 'Neha Gupta', role: 'CASHIER', branches: [sgBranch1.id] },
    { email: 'waiter@spicegarden.in', fullName: 'Vikram Singh', role: 'WAITER', branches: [sgBranch1.id] },
    { email: 'chef@spicegarden.in', fullName: 'Chef Kabir Khan', role: 'KITCHEN_STAFF', branches: [sgBranch1.id] },
    { email: 'inventory@spicegarden.in', fullName: 'Suresh Iyer', role: 'INVENTORY_MANAGER', branches: [sgBranch1.id] },
  ];

  const createdSgUsers = {};
  for (const u of sgUsers) {
    const user = await prisma.user.create({
      data: {
        email: u.email,
        fullName: u.fullName,
        phone: '+91 9876543210',
        passwordHash: demoHash,
      },
    });
    createdSgUsers[u.role] = user;
    await prisma.restaurantMembership.create({
      data: {
        restaurantId: spiceGarden.id,
        userId: user.id,
        roleId: sgRoles.get(u.role).id,
      },
    });
    for (let i = 0; i < u.branches.length; i++) {
      await prisma.branchUserAssignment.create({
        data: {
          restaurantId: spiceGarden.id,
          branchId: u.branches[i],
          userId: user.id,
          isDefault: i === 0,
        },
      });
    }
  }

  // Kitchen Stations for Indiranagar
  const stTandoor = await prisma.kitchenStation.create({
    data: { restaurantId: spiceGarden.id, branchId: sgBranch1.id, code: 'TANDOOR', name: 'Tandoor', color: '#ea580c' },
  });
  const stCurry = await prisma.kitchenStation.create({
    data: { restaurantId: spiceGarden.id, branchId: sgBranch1.id, code: 'CURRY', name: 'Curry', color: '#d97706' },
  });
  const stMain = await prisma.kitchenStation.create({
    data: { restaurantId: spiceGarden.id, branchId: sgBranch1.id, code: 'MAIN', name: 'Main Kitchen', color: '#059669' },
  });
  const stBev = await prisma.kitchenStation.create({
    data: { restaurantId: spiceGarden.id, branchId: sgBranch1.id, code: 'BEV', name: 'Beverage Bar', color: '#0284c7' },
  });

  // Floors & Tables
  const floor1 = await prisma.floor.create({
    data: { restaurantId: spiceGarden.id, branchId: sgBranch1.id, name: 'Main Dining', sortOrder: 1 },
  });
  const floor2 = await prisma.floor.create({
    data: { restaurantId: spiceGarden.id, branchId: sgBranch1.id, name: 'Rooftop Terrace', sortOrder: 2 },
  });

  const sgTables = [];
  const tableSpecs = [
    { floorId: floor1.id, tableNumber: 'T1', capacity: 4, status: 'OCCUPIED', token: 'spice-t1-demo-qr-token' },
    { floorId: floor1.id, tableNumber: 'T2', capacity: 2, status: 'AVAILABLE' },
    { floorId: floor1.id, tableNumber: 'T3', capacity: 4, status: 'AVAILABLE' },
    { floorId: floor1.id, tableNumber: 'T4', capacity: 6, status: 'RESERVED' },
    { floorId: floor1.id, tableNumber: 'T5', capacity: 4, status: 'AVAILABLE' },
    { floorId: floor2.id, tableNumber: 'R1', capacity: 4, status: 'AVAILABLE' },
    { floorId: floor2.id, tableNumber: 'R2', capacity: 6, status: 'AVAILABLE' },
    { floorId: floor2.id, tableNumber: 'R3', capacity: 2, status: 'AVAILABLE' },
  ];

  for (const ts of tableSpecs) {
    const tbl = await prisma.diningTable.create({
      data: {
        restaurantId: spiceGarden.id,
        branchId: sgBranch1.id,
        floorId: ts.floorId,
        tableNumber: ts.tableNumber,
        capacity: ts.capacity,
        status: ts.status,
      },
    });
    await prisma.tableQrCode.create({
      data: {
        restaurantId: spiceGarden.id,
        tableId: tbl.id,
        token: ts.token || crypto.randomBytes(20).toString('hex'),
      },
    });
    sgTables.push(tbl);
  }

  // Menu Categories (with Icons, Images, Subcategories & Special flags)
  const catStarters = await prisma.menuCategory.create({
    data: {
      restaurantId: spiceGarden.id,
      name: 'Starters & Tandoor',
      nameHi: 'स्टार्टर्स और तंदूर',
      slug: 'starters-tandoor',
      icon: '🔥',
      image: '/dishes/paneer-tikka.jpg',
      description: 'Charcoal-grilled appetizers and smoky tandoori plates',
      sortOrder: 1,
    },
  });
  const subCatTandoori = await prisma.menuCategory.create({
    data: {
      restaurantId: spiceGarden.id,
      parentId: catStarters.id,
      name: 'Tandoori Kebabs',
      nameHi: 'तंदूरी कबाब',
      slug: 'tandoori-kebabs',
      icon: '🍢',
      image: '/dishes/chicken-tandoori.jpg',
      sortOrder: 2,
    },
  });
  const catCurries = await prisma.menuCategory.create({
    data: {
      restaurantId: spiceGarden.id,
      name: 'Main Course Curries',
      nameHi: 'मुख्य व्यंजन',
      slug: 'main-course-curries',
      icon: '🍛',
      image: '/dishes/real/paneer-curry-01.jpg',
      description: 'Slow-simmered gravies and classic curries',
      sortOrder: 3,
      isSpecial: true,
    },
  });
  const catBreads = await prisma.menuCategory.create({
    data: {
      restaurantId: spiceGarden.id,
      name: 'Biryani & Breads',
      nameHi: 'बिरयानी और रोटी',
      slug: 'biryani-breads',
      icon: '🍚',
      image: '/dishes/biryani-naan.jpg',
      description: 'Fragrant dum biryani and freshly baked tandoori breads',
      sortOrder: 4,
    },
  });
  const catBev = await prisma.menuCategory.create({
    data: {
      restaurantId: spiceGarden.id,
      name: 'Beverages',
      nameHi: 'पेय पदार्थ',
      slug: 'beverages',
      icon: '🍹',
      image: '/dishes/real/mango-lassi-01.jpg',
      description: 'Chilled lassi, coolers and fresh drinks',
      sortOrder: 5,
    },
  });
  const catDessert = await prisma.menuCategory.create({
    data: {
      restaurantId: spiceGarden.id,
      name: 'Desserts',
      nameHi: 'मिठाइयाँ',
      slug: 'desserts',
      icon: '🍮',
      image: '/dishes/real/gulab-jamun-01.jpg',
      description: 'Warm traditional Indian sweets',
      sortOrder: 6,
    },
  });

  // Add-on Groups
  const addonSpice = await prisma.addonGroup.create({
    data: {
      restaurantId: spiceGarden.id,
      name: 'Extra Sides & Toppings',
      minSelect: 0,
      maxSelect: 3,
      options: {
        create: [
          { name: 'Extra Butter', price: 30 },
          { name: 'Mint Chutney', price: 20 },
          { name: 'Extra Cheese', price: 50 },
        ],
      },
    },
    include: { options: true },
  });

  // Menu Items
  const menuSpecs = [
    {
      categoryId: catStarters.id,
      subcategoryId: subCatTandoori.id,
      code: 'STR-01',
      name: 'Paneer Tikka',
      nameHi: 'पनीर टिक्का',
      description: 'Charcoal-grilled cottage cheese marinated in spiced yogurt',
      dietaryType: 'VEG',
      spiceLevel: 'MEDIUM',
      basePrice: 320,
      imageUrl: '/dishes/paneer-tikka.jpg',
      prepTimeMins: 15,
      isBestSeller: true,
      isChefSpecial: true,
      isRecommended: true,
      allergens: ['Dairy'],
      dietaryTags: ['Gluten-Free', 'High-Protein'],
      stationId: stTandoor.id,
      variants: [{ name: 'Half (4 pcs)', price: 220 }, { name: 'Full (8 pcs)', price: 320, isDefault: true }],
      addonGroupId: addonSpice.id,
    },
    {
      categoryId: catStarters.id,
      subcategoryId: subCatTandoori.id,
      code: 'STR-02',
      name: 'Chicken Tandoori',
      nameHi: 'चिकन तंदूरी',
      description: 'Classic smoky clay-oven roasted chicken',
      dietaryType: 'NON_VEG',
      spiceLevel: 'SPICY',
      basePrice: 380,
      imageUrl: '/dishes/chicken-tandoori.jpg',
      prepTimeMins: 20,
      isBestSeller: true,
      isPopular: true,
      allergens: ['Dairy'],
      dietaryTags: ['Gluten-Free', 'Keto', 'High-Protein'],
      stationId: stTandoor.id,
      variants: [{ name: 'Half', price: 380, isDefault: true }, { name: 'Full', price: 680 }],
    },
    {
      categoryId: catStarters.id,
      code: 'STR-03',
      name: 'Crispy Corn Salt & Pepper',
      nameHi: 'क्रिस्पी कॉर्न',
      description: 'Golden fried sweet corn tossed with scallions and pepper',
      dietaryType: 'VEGAN',
      spiceLevel: 'MILD',
      basePrice: 240,
      imageUrl: '/dishes/real/corn-01.jpg',
      prepTimeMins: 10,
      isNewArrival: true,
      isPopular: true,
      allergens: [],
      dietaryTags: ['Vegan'],
      stationId: stMain.id,
    },
    {
      categoryId: catCurries.id,
      code: 'CUR-01',
      name: 'Dal Makhani',
      nameHi: 'दाल मखनी',
      description: 'Slow-simmered black lentils finished with cream and butter',
      dietaryType: 'VEG',
      spiceLevel: 'MILD',
      basePrice: 290,
      imageUrl: '/dishes/real/dal-makhani-01.jpg',
      prepTimeMins: 15,
      isBestSeller: true,
      isRecommended: true,
      allergens: ['Dairy'],
      dietaryTags: ['Gluten-Free'],
      stationId: stCurry.id,
      addonGroupId: addonSpice.id,
    },
    {
      categoryId: catCurries.id,
      code: 'CUR-02',
      name: 'Butter Chicken',
      nameHi: 'बटर चिकन',
      description: 'Tandoori chicken tikka in velvety tomato makhani gravy',
      dietaryType: 'NON_VEG',
      spiceLevel: 'MEDIUM',
      basePrice: 390,
      imageUrl: '/dishes/real/butter-chicken-01.jpg',
      prepTimeMins: 18,
      isBestSeller: true,
      isChefSpecial: true,
      isPopular: true,
      allergens: ['Dairy', 'Nuts'],
      dietaryTags: ['Gluten-Free', 'High-Protein'],
      stationId: stCurry.id,
      variants: [{ name: 'Regular', price: 390, isDefault: true }, { name: 'Family Bowl', price: 620 }],
    },
    {
      categoryId: catCurries.id,
      code: 'CUR-03',
      name: 'Paneer Butter Masala',
      nameHi: 'पनीर बटर मसाला',
      description: 'Rich cashew-tomato gravy with soft paneer cubes',
      dietaryType: 'VEG',
      spiceLevel: 'MILD',
      basePrice: 340,
      imageUrl: '/dishes/real/paneer-curry-01.jpg',
      prepTimeMins: 15,
      isPopular: true,
      allergens: ['Dairy', 'Nuts'],
      dietaryTags: ['Gluten-Free'],
      stationId: stCurry.id,
    },
    {
      categoryId: catBreads.id,
      code: 'BRD-01',
      name: 'Veg Dum Biryani',
      nameHi: 'वेज दम बिरयानी',
      description: 'Fragrant basmati rice cooked with saffron and seasonal vegetables',
      dietaryType: 'VEG',
      spiceLevel: 'SPICY',
      basePrice: 310,
      imageUrl: '/dishes/biryani-naan.jpg',
      prepTimeMins: 20,
      isRecommended: true,
      isChefSpecial: true,
      allergens: ['Dairy', 'Nuts'],
      dietaryTags: ['Gluten-Free'],
      stationId: stMain.id,
    },
    {
      categoryId: catBreads.id,
      code: 'BRD-02',
      name: 'Garlic Butter Naan',
      nameHi: 'गार्लिक बटर नान',
      description: 'Soft leavened flatbread brushed with roasted garlic butter',
      dietaryType: 'VEG',
      spiceLevel: 'NONE',
      basePrice: 75,
      imageUrl: '/dishes/biryani-naan.jpg',
      prepTimeMins: 8,
      isPopular: true,
      allergens: ['Gluten', 'Dairy'],
      dietaryTags: [],
      stationId: stTandoor.id,
    },
    {
      categoryId: catBev.id,
      code: 'BEV-01',
      name: 'Mango Lassi',
      nameHi: 'मैंगो लस्सी',
      description: 'Chilled Alphonso mango yogurt smoothie',
      dietaryType: 'VEG',
      spiceLevel: 'NONE',
      basePrice: 140,
      imageUrl: '/dishes/real/mango-lassi-01.jpg',
      prepTimeMins: 5,
      isBestSeller: true,
      isRecommended: true,
      allergens: ['Dairy', 'Nuts'],
      dietaryTags: ['Gluten-Free'],
      stationId: stBev.id,
    },
    {
      categoryId: catBev.id,
      code: 'BEV-02',
      name: 'Fresh Lime Soda',
      nameHi: 'फ्रेश लाइम सोडा',
      description: 'Refreshing sweet & salted sparkling lime cooler',
      dietaryType: 'VEGAN',
      spiceLevel: 'NONE',
      basePrice: 110,
      imageUrl: '/dishes/real/nimbu-pani-01.jpg',
      prepTimeMins: 4,
      isNewArrival: true,
      allergens: [],
      dietaryTags: ['Vegan', 'Gluten-Free'],
      stationId: stBev.id,
    },
    {
      categoryId: catDessert.id,
      code: 'DES-01',
      name: 'Gulab Jamun (2 pcs)',
      nameHi: 'गुलाब जामुन',
      description: 'Warm cardamom-infused khoya dumplings in rose syrup',
      dietaryType: 'VEG',
      spiceLevel: 'NONE',
      basePrice: 130,
      imageUrl: '/dishes/real/gulab-jamun-01.jpg',
      prepTimeMins: 6,
      isPopular: true,
      allergens: ['Dairy', 'Gluten', 'Nuts'],
      dietaryTags: [],
      stationId: stMain.id,
    },
  ];

  const createdItems = [];
  for (const ms of menuSpecs) {
    const item = await prisma.menuItem.create({
      data: {
        restaurantId: spiceGarden.id,
        categoryId: ms.categoryId,
        subcategoryId: ms.subcategoryId || null,
        code: ms.code,
        name: ms.name,
        nameHi: ms.nameHi,
        description: ms.description,
        dietaryType: ms.dietaryType,
        spiceLevel: ms.spiceLevel || 'NONE',
        basePrice: ms.basePrice,
        imageUrl: ms.imageUrl,
        prepTimeMins: ms.prepTimeMins,
        isBestSeller: Boolean(ms.isBestSeller),
        isPopular: Boolean(ms.isPopular),
        isNewArrival: Boolean(ms.isNewArrival),
        isRecommended: Boolean(ms.isRecommended),
        isChefSpecial: Boolean(ms.isChefSpecial),
        allergens: ms.allergens || [],
        dietaryTags: ms.dietaryTags || [],
        variants: ms.variants ? { create: ms.variants } : undefined,
        stationRoutes: { create: [{ stationId: ms.stationId }] },
        addonLinks: ms.addonGroupId ? { create: [{ addonGroupId: ms.addonGroupId }] } : undefined,
      },
      include: { variants: true },
    });
    createdItems.push(item);
  }

  // Taxes & Discounts
  const cgst = await prisma.taxRate.create({
    data: { restaurantId: spiceGarden.id, name: 'CGST', ratePercent: 2.5 },
  });
  const sgst = await prisma.taxRate.create({
    data: { restaurantId: spiceGarden.id, name: 'SGST', ratePercent: 2.5 },
  });
  await prisma.discount.createMany({
    data: [
      { restaurantId: spiceGarden.id, code: 'WELCOME10', name: '10% Welcome Offer', type: 'PERCENTAGE', value: 10, minOrderAmt: 300 },
      { restaurantId: spiceGarden.id, code: 'FLAT100', name: 'Flat ₹100 Off', type: 'FIXED', value: 100, minOrderAmt: 750 },
    ],
  });

  // Units, Suppliers, Ingredients, Branch Inventory, Recipes
  const unitKg = await prisma.measurementUnit.create({ data: { restaurantId: spiceGarden.id, code: 'kg', name: 'Kilogram' } });
  const unitL = await prisma.measurementUnit.create({ data: { restaurantId: spiceGarden.id, code: 'l', name: 'Litre' } });
  await prisma.measurementUnit.create({ data: { restaurantId: spiceGarden.id, code: 'pcs', name: 'Pieces' } });

  const supplier1 = await prisma.supplier.create({
    data: {
      restaurantId: spiceGarden.id,
      name: 'FreshFarm Dairy & Produce',
      contactName: 'Ramesh Rao',
      phone: '+91 9900112233',
      email: 'orders@freshfarm.in',
    },
  });

  const ingPaneer = await prisma.ingredient.create({
    data: { restaurantId: spiceGarden.id, unitId: unitKg.id, sku: 'ING-PNR', name: 'Malai Paneer', minStock: 5, costPerUnit: 360 },
  });
  const ingChicken = await prisma.ingredient.create({
    data: { restaurantId: spiceGarden.id, unitId: unitKg.id, sku: 'ING-CHK', name: 'Chicken Cuts', minStock: 8, costPerUnit: 260 },
  });
  const ingCream = await prisma.ingredient.create({
    data: { restaurantId: spiceGarden.id, unitId: unitL.id, sku: 'ING-CRM', name: 'Fresh Cream', minStock: 6, costPerUnit: 220 },
  });

  await prisma.branchInventory.createMany({
    data: [
      { restaurantId: spiceGarden.id, branchId: sgBranch1.id, ingredientId: ingPaneer.id, currentStock: 24.5 },
      { restaurantId: spiceGarden.id, branchId: sgBranch1.id, ingredientId: ingChicken.id, currentStock: 18.0 },
      { restaurantId: spiceGarden.id, branchId: sgBranch1.id, ingredientId: ingCream.id, currentStock: 3.5 }, // Low stock!
    ],
  });

  // Recipe link: Paneer Tikka uses 0.25kg Malai Paneer
  await prisma.menuItemRecipe.create({
    data: { menuItemId: createdItems[0].id, ingredientId: ingPaneer.id, unitId: unitKg.id, quantity: 0.25 },
  });

  await prisma.purchaseOrder.create({
    data: {
      restaurantId: spiceGarden.id,
      branchId: sgBranch1.id,
      supplierId: supplier1.id,
      poNumber: 'PO-0101',
      status: 'ORDERED',
      totalAmount: 4400,
      items: {
        create: [{ ingredientId: ingCream.id, orderedQty: 20, unitCost: 220 }],
      },
    },
  });

  // Customers & Reservations
  const cust1 = await prisma.customer.create({
    data: {
      restaurantId: spiceGarden.id,
      name: 'Ananya Mehta',
      phone: '+91 9845012345',
      email: 'ananya@example.com',
      loyaltyPoints: 45,
      totalVisits: 3,
      totalSpent: 2850,
    },
  });

  const tonight = new Date();
  tonight.setHours(20, 30, 0, 0);
  await prisma.reservation.create({
    data: {
      restaurantId: spiceGarden.id,
      branchId: sgBranch1.id,
      customerId: cust1.id,
      tableId: sgTables[3].id,
      guestName: 'Ananya Mehta',
      guestPhone: '+91 9845012345',
      partySize: 6,
      reservedFor: tonight,
      status: 'CONFIRMED',
      notes: 'Birthday celebration table',
    },
  });

  // Active Dine-In Order #ORD-0101 on Table T1 (multi-station KDS demo!)
  const t1Session = await prisma.tableSession.create({
    data: {
      restaurantId: spiceGarden.id,
      branchId: sgBranch1.id,
      tableId: sgTables[0].id,
      sessionToken: 'demo-session-t1',
      guestCount: 4,
      status: 'ACTIVE',
    },
  });

  const activeOrder = await prisma.order.create({
    data: {
      restaurantId: spiceGarden.id,
      branchId: sgBranch1.id,
      orderNumber: 'ORD-0101',
      orderType: 'DINE_IN',
      status: 'PREPARING',
      tableId: sgTables[0].id,
      tableSessionId: t1Session.id,
      customerId: cust1.id,
      waiterId: createdSgUsers.WAITER.id,
      createdById: createdSgUsers.WAITER.id,
      subtotal: 760,
      notes: 'Less spicy for kids',
    },
  });

  const oi1 = await prisma.orderItem.create({
    data: {
      orderId: activeOrder.id,
      menuItemId: createdItems[0].id, // Paneer Tikka -> Tandoor
      itemName: 'Paneer Tikka',
      variantName: 'Full (8 pcs)',
      quantity: 1,
      unitPrice: 320,
      totalPrice: 320,
      status: 'PREPARING',
    },
  });
  const oi2 = await prisma.orderItem.create({
    data: {
      orderId: activeOrder.id,
      menuItemId: createdItems[3].id, // Dal Makhani -> Curry
      itemName: 'Dal Makhani',
      quantity: 1,
      unitPrice: 290,
      totalPrice: 290,
      status: 'READY',
    },
  });
  const oi3 = await prisma.orderItem.create({
    data: {
      orderId: activeOrder.id,
      menuItemId: createdItems[7].id, // Garlic Butter Naan -> Tandoor
      itemName: 'Garlic Butter Naan',
      quantity: 2,
      unitPrice: 75,
      totalPrice: 150,
      status: 'NEW',
    },
  });

  await prisma.kitchenTicket.create({
    data: {
      restaurantId: spiceGarden.id,
      branchId: sgBranch1.id,
      orderId: activeOrder.id,
      stationId: stTandoor.id,
      ticketNumber: 'ORD-0101-K1',
      status: 'PREPARING',
      startedAt: new Date(),
      items: {
        create: [
          { orderItemId: oi1.id, status: 'PREPARING' },
          { orderItemId: oi3.id, status: 'NEW' },
        ],
      },
    },
  });

  await prisma.kitchenTicket.create({
    data: {
      restaurantId: spiceGarden.id,
      branchId: sgBranch1.id,
      orderId: activeOrder.id,
      stationId: stCurry.id,
      ticketNumber: 'ORD-0101-K2',
      status: 'READY',
      startedAt: new Date(),
      readyAt: new Date(),
      items: {
        create: [{ orderItemId: oi2.id, status: 'READY' }],
      },
    },
  });

  // Historical Completed Paid Orders for Analytics
  const completedOrder = await prisma.order.create({
    data: {
      restaurantId: spiceGarden.id,
      branchId: sgBranch1.id,
      orderNumber: 'ORD-0100',
      orderType: 'TAKEAWAY',
      status: 'COMPLETED',
      customerId: cust1.id,
      createdById: createdSgUsers.CASHIER.id,
      subtotal: 1080,
      items: {
        create: [
          { menuItemId: createdItems[4].id, itemName: 'Butter Chicken', quantity: 2, unitPrice: 390, totalPrice: 780, status: 'SERVED' },
          { menuItemId: createdItems[6].id, itemName: 'Veg Dum Biryani', quantity: 1, unitPrice: 300, totalPrice: 300, status: 'SERVED' },
        ],
      },
    },
  });

  const bill1 = await prisma.bill.create({
    data: {
      restaurantId: spiceGarden.id,
      branchId: sgBranch1.id,
      orderId: completedOrder.id,
      billNumber: 'INV-01001',
      subtotal: 1080,
      discountTotal: 0,
      serviceCharge: 0,
      taxTotal: 54,
      grandTotal: 1134,
      paidAmount: 1134,
      status: 'PAID',
      items: {
        create: [
          { description: 'Butter Chicken', quantity: 2, unitPrice: 390, totalPrice: 780 },
          { description: 'Veg Dum Biryani', quantity: 1, unitPrice: 300, totalPrice: 300 },
        ],
      },
      taxLines: {
        create: [
          { taxRateId: cgst.id, taxName: 'CGST', ratePercent: 2.5, taxAmount: 27 },
          { taxRateId: sgst.id, taxName: 'SGST', ratePercent: 2.5, taxAmount: 27 },
        ],
      },
    },
  });

  await prisma.payment.create({
    data: {
      restaurantId: spiceGarden.id,
      branchId: sgBranch1.id,
      billId: bill1.id,
      cashierId: createdSgUsers.CASHIER.id,
      method: 'UPI',
      amount: 1134,
      referenceNo: 'UPI-44991023',
      status: 'COMPLETED',
    },
  });

  await prisma.expense.createMany({
    data: [
      { restaurantId: spiceGarden.id, branchId: sgBranch1.id, category: 'Utilities', title: 'Commercial Gas & Electricity', amount: 420 },
      { restaurantId: spiceGarden.id, branchId: sgBranch1.id, category: 'Supplies', title: 'Fresh Vegetables Morning Lot', amount: 310 },
    ],
  });

  // =========================================================
  // TENANT 2: FOOD PALACE (Isolated SaaS Tenant)
  // =========================================================
  const foodPalace = await prisma.restaurant.create({
    data: {
      name: 'Food Palace',
      slug: 'food-palace',
      email: 'hello@foodpalace.in',
      phone: '+91 2249887766',
      address: 'MG Road, Mumbai 400001',
      currency: 'INR',
      currencySymbol: '₹',
      status: 'ACTIVE',
    },
  });

  await prisma.restaurantSubscription.create({
    data: {
      restaurantId: foodPalace.id,
      planId: starterPlan.id,
      status: 'ACTIVE',
      endsAt: subEnds,
      amountPaid: 1999,
    },
  });

  const fpBranch = await prisma.branch.create({
    data: {
      restaurantId: foodPalace.id,
      code: 'MUM',
      name: 'Food Palace MG Road',
      address: 'MG Road, Fort, Mumbai',
      isMain: true,
    },
  });

  const fpRoles = await createRolesForRestaurant(foodPalace.id);
  const fpOwner = await prisma.user.create({
    data: {
      email: 'owner@foodpalace.in',
      fullName: 'Karan Malhotra',
      passwordHash: demoHash,
    },
  });

  await prisma.restaurantMembership.create({
    data: {
      restaurantId: foodPalace.id,
      userId: fpOwner.id,
      roleId: fpRoles.get('RESTAURANT_OWNER').id,
    },
  });
  await prisma.branchUserAssignment.create({
    data: { restaurantId: foodPalace.id, branchId: fpBranch.id, userId: fpOwner.id, isDefault: true },
  });

  const fpStation = await prisma.kitchenStation.create({
    data: { restaurantId: foodPalace.id, branchId: fpBranch.id, code: 'MAIN', name: 'Main Kitchen', color: '#8b5cf6' },
  });
  const fpFloor = await prisma.floor.create({
    data: { restaurantId: foodPalace.id, branchId: fpBranch.id, name: 'Ground Floor', sortOrder: 1 },
  });
  const fpTable = await prisma.diningTable.create({
    data: { restaurantId: foodPalace.id, branchId: fpBranch.id, floorId: fpFloor.id, tableNumber: 'FP-1', capacity: 4 },
  });
  await prisma.tableQrCode.create({
    data: { restaurantId: foodPalace.id, tableId: fpTable.id, token: 'foodpalace-t1-demo-qr-token' },
  });
  const fpCat = await prisma.menuCategory.create({
    data: { restaurantId: foodPalace.id, name: 'Artisan Burgers & Bowls', nameHi: 'बर्गर और बाउल्स', sortOrder: 1 },
  });
  await prisma.menuItem.create({
    data: {
      restaurantId: foodPalace.id,
      categoryId: fpCat.id,
      code: 'FP-01',
      name: 'Truffle Mushroom Burger',
      nameHi: 'ट्रफल मशरूम बर्गर',
      dietaryType: 'VEG',
      basePrice: 350,
      stationRoutes: { create: [{ stationId: fpStation.id }] },
    },
  });
  await prisma.taxRate.create({
    data: { restaurantId: foodPalace.id, name: 'GST 5%', ratePercent: 5.0 },
  });

  console.log('Seed completed successfully!');
}

main()
  .catch((e) => {
    console.error('Seed error:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
