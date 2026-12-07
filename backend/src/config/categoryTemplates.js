export const CATEGORY_TEMPLATES = [
  // Core Indian & Main Food
  { group: 'Main Food', name: 'Starters & Tandoor', nameHi: 'स्टार्टर्स और तंदूर', icon: '🍢', image: '/dishes/paneer-tikka.jpg', description: 'Charcoal-grilled tikkas, kebabs and starters' },
  { group: 'Main Food', name: 'Soups & Salads', nameHi: 'सूप और सलाद', icon: '🍲', image: '/dishes/real/soup-01.jpg', description: 'Warm broths, cream soups and fresh salads' },
  { group: 'Main Food', name: 'Main Course Curries', nameHi: 'मुख्य व्यंजन', icon: '🍛', image: '/dishes/real/paneer-curry-01.jpg', description: 'Slow-simmered gravies and classic curries' },
  { group: 'Main Food', name: 'Biryani & Rice', nameHi: 'बिरयानी और चावल', icon: '🍚', image: '/dishes/biryani-naan.jpg', description: 'Fragrant dum biryanis and aromatic pulao' },
  { group: 'Main Food', name: 'Breads', nameHi: 'रोटी और नान', icon: '🫓', image: '/dishes/real/naan-01.jpg', description: 'Freshly baked naan, roti, kulcha and parathas' },
  { group: 'Main Food', name: 'Thali & Combos', nameHi: 'थाली और कॉम्बो', icon: '🍱', image: '/dishes/real/thali-01.jpg', description: 'Complete regional thalis and value meal boxes' },
  { group: 'Main Food', name: 'South Indian', nameHi: 'साउथ इंडियन', icon: '🥞', image: '/dishes/real/dosa-01.jpg', description: 'Crispy dosas, steamed idli, vada and uttapam' },
  { group: 'Main Food', name: 'Seafood', nameHi: 'सीफूड', icon: '🦐', image: '/dishes/real/seafood-01.jpg', description: 'Coastal fish curries, prawns and tandoori grills' },

  // Global & Fast Food
  { group: 'International', name: 'Chinese & Asian', nameHi: 'चाइनीज़ और एशियन', icon: '🥡', image: '/dishes/real/noodles-01.jpg', description: 'Wok-tossed noodles, manchurian, momos and dim sums' },
  { group: 'International', name: 'Pizza', nameHi: 'पिज़्ज़ा', icon: '🍕', image: '/dishes/real/pizza-01.jpg', description: 'Hand-tossed stone-baked pizzas' },
  { group: 'International', name: 'Pasta', nameHi: 'पास्ता', icon: '🍝', image: '/dishes/real/pasta-01.jpg', description: 'Creamy Alfredo, Arrabbiata and baked pastas' },
  { group: 'International', name: 'Burgers & Sandwiches', nameHi: 'बर्गर और सैंडविच', icon: '🍔', image: '/dishes/real/burger-01.jpg', description: 'Gourmet burgers, grilled and club sandwiches' },
  { group: 'International', name: 'Rolls & Wraps', nameHi: 'रोल्स और रैप्स', icon: '🌯', image: '/dishes/real/wraps-01.jpg', description: 'Kathi rolls, shawarma and stuffed wraps' },
  { group: 'International', name: 'Snacks & Fast Food', nameHi: 'स्नैक्स और फास्ट फूड', icon: '🍟', image: '/dishes/real/snacks-01.jpg', description: 'Crispy fries, samosa, nuggets and nachos' },

  // Cafe, Morning & Sweets
  { group: 'Cafe & Sides', name: 'Breakfast', nameHi: 'नाश्ता', icon: '🍳', image: '/dishes/real/breakfast-01.jpg', description: 'Morning poha, stuffed parathas and omelettes' },
  { group: 'Cafe & Sides', name: 'Beverages', nameHi: 'पेय पदार्थ', icon: '🍹', image: '/dishes/real/mango-lassi-01.jpg', description: 'Juices, milkshakes, coffee, tea, mocktails & coolers' },
  { group: 'Cafe & Sides', name: 'Desserts & Ice Cream', nameHi: 'मिठाइयाँ और आइसक्रीम', icon: '🍮', image: '/dishes/real/gulab-jamun-01.jpg', description: 'Traditional sweets, kulfi and artisanal ice creams' },
  { group: 'Cafe & Sides', name: 'Bakery & Confectionery', nameHi: 'बेकरी और केक', icon: '🥐', image: '/dishes/real/bakery-01.jpg', description: 'Fresh croissants, cakes, pastries and cookies' },
  { group: 'Cafe & Sides', name: 'Waffles & Pancakes', nameHi: 'वैफल्स और पैनकेक', icon: '🧇', image: '/dishes/real/waffles-01.jpg', description: 'Belgian waffles and warm maple pancake stacks' },

  // Specialty & Occasions
  { group: 'Specialty', name: 'Kids Special', nameHi: 'किड्स स्पेशल', icon: '🧒', image: '/dishes/real/kids-01.jpg', description: 'Mild, fun kid-friendly favorites' },
  { group: 'Specialty', name: 'Healthy & Diet Food', nameHi: 'हेल्दी और डाइट फूड', icon: '🥗', image: '/dishes/real/salad-01.jpg', description: 'High-protein bowls, keto plates and superfood salads' },
  { group: 'Specialty', name: "Chef's Special", nameHi: 'शेफ स्पेशल', icon: '👨‍🍳', image: '/dishes/chicken-tandoori.jpg', description: 'Signature gourmet creations crafted by the head chef', isSpecial: true },
  { group: 'Specialty', name: 'Seasonal Specials', nameHi: 'सीज़नल स्पेशल', icon: '✨', image: '/dishes/paneer-tikka.jpg', description: 'Limited-time seasonal delights', isSeasonal: true },
  { group: 'Specialty', name: 'Party & Family Packs', nameHi: 'पार्टी और फैमिली पैक', icon: '🎉', image: '/dishes/biryani-naan.jpg', description: 'Generous sharing buckets and group combos' },

  // Complete 18 Beverages Subcategories (under Beverages parent category)
  { group: 'Beverages Subcategories', parentName: 'Beverages', name: 'Fresh Juices', nameHi: 'ताज़ा जूस', icon: '🧃', image: '/dishes/real/juice-01.jpg', description: 'Orange, Mango, Mosambi, Watermelon' },
  { group: 'Beverages Subcategories', parentName: 'Beverages', name: 'Milkshakes', nameHi: 'मिल्कशेक', icon: '🥤', image: '/dishes/real/milkshake-01.jpg', description: 'Chocolate, Oreo, Strawberry, Vanilla' },
  { group: 'Beverages Subcategories', parentName: 'Beverages', name: 'Cold Coffee', nameHi: 'कोल्ड कॉफी', icon: '🧋', image: '/dishes/real/cold-coffee-01.jpg', description: 'Classic, Mocha, Frappe' },
  { group: 'Beverages Subcategories', parentName: 'Beverages', name: 'Hot Coffee', nameHi: 'हॉट कॉफी', icon: '☕', image: '/dishes/real/hot-coffee-01.jpg', description: 'Espresso, Cappuccino, Latte, Americano' },
  { group: 'Beverages Subcategories', parentName: 'Beverages', name: 'Tea & Chai', nameHi: 'चाय', icon: '🫖', image: '/dishes/real/tea-01.jpg', description: 'Masala Tea, Ginger Tea, Green Tea' },
  { group: 'Beverages Subcategories', parentName: 'Beverages', name: 'Iced Tea', nameHi: 'आइस्ड टी', icon: '🧊', image: '/dishes/real/iced-tea-01.jpg', description: 'Lemon, Peach, Mint' },
  { group: 'Beverages Subcategories', parentName: 'Beverages', name: 'Mocktails', nameHi: 'मॉकटेल', icon: '🍸', image: '/dishes/real/mojito-01.jpg', description: 'Virgin Mojito, Blue Lagoon, Fruit Punch' },
  { group: 'Beverages Subcategories', parentName: 'Beverages', name: 'Smoothies', nameHi: 'स्मूदी', icon: '🍓', image: '/dishes/real/smoothie-01.jpg', description: 'Banana, Berry, Mango, Tropical' },
  { group: 'Beverages Subcategories', parentName: 'Beverages', name: 'Soft Drinks', nameHi: 'सॉफ्ट ड्रिंक्स', icon: '🫧', image: '/dishes/real/soft-drink-01.jpg', description: 'Cola, Sprite, Fanta, Limca' },
  { group: 'Beverages Subcategories', parentName: 'Beverages', name: 'Lassi', nameHi: 'लस्सी', icon: '🥛', image: '/dishes/real/lassi-01.jpg', description: 'Sweet, Salted, Mango Lassi' },
  { group: 'Beverages Subcategories', parentName: 'Beverages', name: 'Traditional Drinks', nameHi: 'पारंपरिक पेय', icon: '🏺', image: '/dishes/real/traditional-drinks-01.jpg', description: 'Chaas, Jaljeera, Aam Panna' },
  { group: 'Beverages Subcategories', parentName: 'Beverages', name: 'Soda', nameHi: 'सोडा', icon: '🍋', image: '/dishes/real/soda-01.jpg', description: 'Lemon Soda, Masala Soda' },
  { group: 'Beverages Subcategories', parentName: 'Beverages', name: 'Energy & Sports Drinks', nameHi: 'एनर्जी ड्रिंक्स', icon: '⚡', image: '/dishes/real/energy-01.jpg', description: 'Energy Drinks, Sports Drinks' },
  { group: 'Beverages Subcategories', parentName: 'Beverages', name: 'Hot Beverages', nameHi: 'हॉट बेवरेज', icon: '🍵', image: '/dishes/real/hot-bev-01.jpg', description: 'Hot Chocolate, Turmeric Milk' },
  { group: 'Beverages Subcategories', parentName: 'Beverages', name: 'Packaged Water', nameHi: 'पैकेज्ड वाटर', icon: '💧', image: '/dishes/real/water-01.jpg', description: 'Mineral Water, Sparkling Water' },
  { group: 'Beverages Subcategories', parentName: 'Beverages', name: 'Packaged Juices', nameHi: 'पैकेज्ड जूस', icon: '🥥', image: '/dishes/real/packaged-juice-01.jpg', description: 'Fruit Juice, Coconut Water' },
  { group: 'Beverages Subcategories', parentName: 'Beverages', name: 'Protein Drinks', nameHi: 'प्रोटीन ड्रिंक्स', icon: '💪', image: '/dishes/real/protein-drink-01.jpg', description: 'Protein Shake, Health Drinks' },
  { group: 'Beverages Subcategories', parentName: 'Beverages', name: 'Seasonal Drinks', nameHi: 'सीज़नल ड्रिंक्स', icon: '🌾', image: '/dishes/real/seasonal-drink-01.jpg', description: 'Sugarcane Juice, Thandai, Sattu' },
];
