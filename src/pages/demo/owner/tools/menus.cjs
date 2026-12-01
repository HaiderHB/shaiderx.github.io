// The 15 fictional menus behind the Owner demo: the gold item / price lists the eval scores against,
// and the layout + "photo" settings make-menus.cjs renders them with. Every restaurant here is made up.
// Prices are numbers; null = printed as "MP" (market price), which the extraction must flag, not guess.
// options: modifiers as printed (sizes, add-ons); `price` is the printed amount for that option.
//
// layout: classic | chalk | twocol | pricecol | grid | sizes | below
// fmt:    plain ("14") | cents ("14.50") | dollars ("$14.50") | dollarsRound ("$14") | one ("7.5")
// photo:  rotX / rotZ (degrees), blur (px), glare (0-1), bg (table), scale (output width px)

const menus = [
  {
    id: 'nonna',
    sample: true,
    restaurant: "Nonna Rosa's Trattoria",
    tagline: 'Cucina di casa · Est. 1987',
    layout: 'classic',
    font: { head: 'Playfair Display', body: 'Cormorant Garamond' },
    paper: '#f6efe1',
    ink: '#2b1d14',
    accent: '#8c2f1c',
    fmt: 'plain',
    photo: { rotX: 9, rotZ: -0.8, blur: 0.5, glare: 0.18, bg: 'wood', width: 1250 },
    hard: 'Phone photo at an angle; a coffee ring on one price; a market-price dish; pizza in two sizes',
    sections: [
      {
        name: 'Antipasti',
        items: [
          { name: 'Arancini', desc: 'saffron risotto, mozzarella, marinara', price: 12 },
          { name: 'Burrata', desc: 'heirloom tomato, basil oil, grilled bread', price: 16 },
          { name: 'Calamari Fritti', desc: 'lemon aioli, Calabrian chili', price: 15 },
          { name: 'Insalata Rosa', desc: 'little gem, shaved fennel, orange, pecorino', price: 13 },
        ],
      },
      {
        name: 'Pasta',
        note: 'Gluten-free pasta available +3',
        items: [
          { name: 'Cacio e Pepe', desc: 'tonnarelli, pecorino romano, black pepper', price: 19 },
          {
            name: 'Rigatoni alla Vodka',
            desc: 'tomato cream, Calabrian chili · add burrata +5',
            price: 21,
            options: [{ name: 'Add burrata', price: 5 }],
          },
          { name: 'Tagliatelle Bolognese', desc: 'beef & pork ragù, parmigiano', price: 23 },
          { name: 'Lasagna della Nonna', desc: 'seven layers, béchamel, Sunday sauce', price: 24 },
          { name: 'Linguine alle Vongole', desc: 'littleneck clams, garlic, white wine', price: null },
        ],
      },
      {
        name: 'Pizza',
        note: '12" or 16"',
        items: [
          { name: 'Margherita', desc: 'San Marzano, fior di latte, basil', price: 16, options: [{ name: '16"', price: 22 }] },
          { name: 'Diavola', desc: 'spicy salami, chili honey', price: 19, options: [{ name: '16"', price: 26 }] },
          { name: 'Funghi', desc: 'roasted mushrooms, fontina, thyme', price: 18, options: [{ name: '16"', price: 25 }] },
        ],
      },
      {
        name: 'Secondi',
        items: [
          { name: 'Chicken Parmigiana', desc: 'with rigatoni pomodoro', price: 27 },
          { name: 'Branzino', desc: 'whole roasted, salsa verde, potatoes', price: 34 },
          { name: 'Veal Saltimbocca', desc: 'prosciutto, sage, white wine butter', price: 32, smudge: 'stain' },
        ],
      },
      {
        name: 'Dolci',
        items: [
          { name: 'Tiramisu', desc: 'mascarpone, espresso, cocoa', price: 10 },
          { name: 'Cannoli', desc: 'two, ricotta & pistachio', price: 9 },
          { name: 'Affogato', desc: 'vanilla gelato, hot espresso', price: 8 },
        ],
      },
    ],
  },
  {
    id: 'lumbre',
    sample: true,
    restaurant: 'Taquería La Lumbre',
    tagline: 'Tortillas hechas a mano',
    layout: 'chalk',
    font: { head: 'Permanent Marker', body: 'Caveat' },
    paper: '#1f2523',
    ink: '#f3f1ea',
    accent: '#f2c94c',
    fmt: 'dollars',
    photo: { rotX: 4, rotZ: 2.2, blur: 0.8, glare: 0.1, bg: 'brick', width: 1250 },
    hard: 'Handwritten chalkboard; add-ons as a side note',
    sections: [
      {
        name: 'Tacos',
        items: [
          { name: 'Al Pastor', desc: 'pineapple, onion, cilantro', price: 3.75 },
          { name: 'Carne Asada', price: 4.25 },
          { name: 'Pollo Asado', price: 3.5 },
          { name: 'Carnitas', price: 3.75 },
          { name: 'Hongos', desc: 'mushroom, vegan', price: 3.5 },
        ],
      },
      {
        name: 'Burritos',
        note: 'Make it super +2.50 · add avocado +1.75',
        items: [
          { name: 'Burrito Regular', desc: 'rice, beans, salsa, your meat', price: 11.5 },
          { name: 'Burrito Mojado', desc: 'smothered in red sauce & cheese', price: 14 },
        ],
      },
      {
        name: 'Platos',
        items: [
          { name: 'Quesabirria', desc: '3 tacos + consomé', price: 15.95 },
          { name: 'Enchiladas Verdes', price: 13.5 },
          { name: 'Torta Ahogada', price: 12.75 },
        ],
      },
      {
        name: 'Bebidas',
        items: [
          { name: 'Horchata', price: 3.5 },
          { name: 'Jamaica', price: 3.5 },
          { name: 'Mexican Coke', price: 3.25 },
        ],
      },
    ],
  },
  {
    id: 'ginger',
    sample: true,
    restaurant: 'Lucky Ginger Noodle House',
    tagline: 'Hand-pulled since this morning',
    layout: 'twocol',
    font: { head: 'Oswald', body: 'Josefin Sans' },
    paper: '#fbf6ec',
    ink: '#1d1a17',
    accent: '#b3261e',
    fmt: 'cents',
    photo: { rotX: 20, rotZ: 6.5, blur: 1.3, glare: 0.22, bg: 'steel', width: 1050 },
    hard: 'Two tight columns with dot leaders, shot at a steep angle; one market price',
    sections: [
      {
        name: 'Small Plates',
        items: [
          { name: 'Scallion Pancake', price: 7.5 },
          { name: 'Pork & Chive Dumplings', desc: 'six, pan-fried', price: 9 },
          { name: 'Smashed Cucumber', desc: 'black vinegar, garlic', price: 6.5 },
          { name: 'Salt & Pepper Tofu', price: 8.5 },
          { name: 'Wontons in Chili Oil', desc: 'eight', price: 10 },
        ],
      },
      {
        name: 'Noodle Soups',
        items: [
          { name: 'Beef Noodle Soup', desc: 'braised shank, bok choy', price: 16.5 },
          { name: 'Wonton Noodle Soup', price: 14 },
          { name: 'Dan Dan Noodles', desc: 'mild, medium or hot', price: 13.5 },
        ],
      },
      {
        name: 'From the Wok',
        items: [
          { name: 'Kung Pao Chicken', price: 15.5 },
          { name: 'Mapo Tofu', desc: 'Sichuan pepper, pork', price: 14 },
          { name: 'Dry-Fried Green Beans', price: 12 },
          { name: 'Black Pepper Beef', price: 18.5, smudge: 'fold' },
          { name: 'Garlic Pea Shoots', desc: 'seasonal', price: null },
        ],
      },
      {
        name: 'Rice',
        items: [
          { name: 'Yangzhou Fried Rice', desc: 'add fried egg +1.50', price: 12.5, options: [{ name: 'Add fried egg', price: 1.5 }] },
          { name: 'Steamed Jasmine Rice', price: 2.5 },
        ],
      },
      {
        name: 'Drinks',
        items: [
          { name: 'Hong Kong Milk Tea', price: 5 },
          { name: 'Lychee Soda', price: 4.5 },
        ],
      },
    ],
  },
  {
    id: 'juniper',
    sample: true,
    restaurant: 'Juniper Street Diner',
    tagline: 'Breakfast all day',
    layout: 'grid',
    font: { head: 'Bebas Neue', body: 'Roboto Slab' },
    paper: '#fffdf7',
    ink: '#14213d',
    accent: '#d1495b',
    fmt: 'dollars',
    photo: { rotX: 3, rotZ: -2, blur: 0.4, glare: 0.55, bg: 'formica', width: 1250 },
    hard: 'Laminated card with a glare spot; prices like $9.99',
    sections: [
      {
        name: 'Breakfast',
        items: [
          { name: 'Two Eggs Any Style', desc: 'with bacon or sausage, toast', price: 9.99 },
          {
            name: 'Buttermilk Pancakes',
            desc: 'add blueberries +1.50',
            price: 10.49,
            options: [{ name: 'Add blueberries', price: 1.5 }],
          },
          { name: 'Country Benedict', desc: 'biscuit, sausage gravy', price: 14.99, smudge: 'glare' },
          { name: 'Corned Beef Hash', price: 13.49 },
          { name: 'Veggie Omelette', price: 12.99 },
        ],
      },
      {
        name: 'Burgers',
        note: 'Sub a plant-based patty +3',
        items: [
          { name: 'Classic Cheeseburger', price: 13.99 },
          { name: 'Patty Melt', desc: 'rye, grilled onion', price: 14.49 },
          { name: 'Mushroom Swiss', price: 14.99 },
        ],
      },
      {
        name: 'Sides',
        items: [
          { name: 'Hash Browns', price: 4.49 },
          { name: 'Fries', price: 4.99 },
          { name: 'Onion Rings', price: 5.99 },
        ],
      },
      {
        name: 'Shakes',
        items: [{ name: 'Milkshake', desc: 'chocolate, vanilla or strawberry', price: 6.99 }],
      },
    ],
  },
  {
    id: 'saffron',
    restaurant: 'Saffron Table',
    tagline: 'Indian kitchen & tandoor',
    layout: 'pricecol',
    font: { head: 'Cinzel', body: 'Lora' },
    paper: '#fff8ec',
    ink: '#3a1f10',
    accent: '#c26a12',
    fmt: 'plain',
    photo: { rotX: 6, rotZ: 1.5, blur: 0.5, glare: 0.12, bg: 'linen', width: 1250 },
    hard: 'Prices in a far-right column, wide gap from the names',
    sections: [
      {
        name: 'Starters',
        items: [
          { name: 'Samosa', desc: 'two, potato & pea', price: 7 },
          { name: 'Onion Bhaji', price: 8 },
          { name: 'Chicken 65', desc: 'curry leaf, chili', price: 11 },
        ],
      },
      {
        name: 'Curries',
        note: 'lamb +3 · shrimp +4',
        items: [
          { name: 'Butter Chicken', price: 19 },
          { name: 'Lamb Rogan Josh', price: 22, smudge: 'stain' },
          { name: 'Palak Paneer', price: 17 },
          { name: 'Chana Masala', price: 15 },
        ],
      },
      {
        name: 'Tandoor & Breads',
        items: [
          { name: 'Tandoori Chicken', desc: 'half bird', price: 18 },
          { name: 'Garlic Naan', price: 4 },
          { name: 'Plain Naan', price: 3 },
        ],
      },
      {
        name: 'Rice',
        items: [
          { name: 'Basmati Rice', price: 4 },
          { name: 'Lamb Biryani', price: 23 },
        ],
      },
    ],
  },
  {
    id: 'koen',
    restaurant: 'Kōen Sushi Bar',
    tagline: 'Omakase · à la carte',
    layout: 'pricecol',
    font: { head: 'Shippori Mincho', body: 'Noto Sans JP' },
    paper: '#f4f1ea',
    ink: '#111111',
    accent: '#a4161a',
    fmt: 'one',
    photo: { rotX: 0, rotZ: 0, blur: 0.3, glare: 0, bg: 'none', width: 1000 },
    hard: 'Small type; prices with one decimal ("7.5")',
    sections: [
      {
        name: 'Nigiri · two pieces',
        items: [
          { name: 'Salmon', price: 7.5 },
          { name: 'Tuna', price: 8.5 },
          { name: 'Yellowtail', price: 8 },
          { name: 'Unagi', price: 9 },
          { name: 'Tamago', price: 5 },
        ],
      },
      {
        name: 'Rolls',
        items: [
          { name: 'California Roll', price: 9 },
          { name: 'Spicy Tuna Roll', price: 10.5 },
          { name: 'Dragon Roll', desc: 'eel, avocado, cucumber', price: 16 },
          { name: 'Rainbow Roll', price: 17 },
          { name: 'Cucumber Roll', price: 6.5 },
        ],
      },
      {
        name: 'Kitchen',
        items: [
          { name: 'Miso Soup', price: 4 },
          { name: 'Edamame', price: 5.5 },
          { name: 'Chicken Karaage', price: 11 },
        ],
      },
    ],
  },
  {
    id: 'heron',
    restaurant: 'Blue Heron Café',
    tagline: 'Coffee · pastry · toast',
    layout: 'sizes',
    sizes: ['12 oz', '16 oz'],
    font: { head: 'Patrick Hand', body: 'Patrick Hand' },
    paper: '#d9c3a0',
    ink: '#2a2118',
    accent: '#1d4e89',
    fmt: 'cents',
    photo: { rotX: 7, rotZ: -4, blur: 0.6, glare: 0.1, bg: 'wood', width: 1250 },
    hard: 'Handwriting on kraft paper; a size table (12 oz / 16 oz)',
    sections: [
      {
        name: 'Coffee & Tea',
        note: 'Oat milk +0.75',
        items: [
          { name: 'Drip Coffee', price: 3, options: [{ name: '16 oz', price: 3.5 }] },
          { name: 'Latte', price: 5, options: [{ name: '16 oz', price: 5.75 }] },
          { name: 'Cappuccino', price: 4.75 },
          { name: 'Chai Latte', price: 5.25, options: [{ name: '16 oz', price: 6 }] },
          { name: 'Matcha Latte', price: 5.75, options: [{ name: '16 oz', price: 6.5 }] },
        ],
      },
      {
        name: 'Pastry',
        items: [
          { name: 'Butter Croissant', price: 4.25 },
          { name: 'Almond Croissant', price: 5.25 },
          { name: 'Blueberry Muffin', price: 4 },
          { name: 'Morning Bun', price: 4.75 },
        ],
      },
      {
        name: 'Toast',
        items: [
          { name: 'Avocado Toast', desc: 'chili flake, lemon, sea salt', price: 11 },
          { name: 'Ricotta Toast', desc: 'honey, thyme', price: 10 },
        ],
      },
    ],
  },
  {
    id: 'smoke',
    restaurant: 'Smoke & Pine BBQ',
    tagline: 'Post oak · 14 hours',
    layout: 'grid',
    font: { head: 'Bebas Neue', body: 'Oswald' },
    paper: '#191512',
    ink: '#f5eee2',
    accent: '#e07a2f',
    fmt: 'plain',
    photo: { rotX: 26, rotZ: -1.5, blur: 0.7, glare: 0.08, bg: 'brick', width: 1250 },
    hard: 'Steep low-angle shot; meats priced per half pound',
    sections: [
      {
        name: 'Meats · per half pound',
        items: [
          { name: 'Brisket', price: 15 },
          { name: 'Pulled Pork', price: 12 },
          { name: 'Smoked Turkey', price: 13 },
          { name: 'Spare Ribs', desc: 'half rack 18 · full rack 32', price: 18, options: [{ name: 'Full rack', price: 32 }] },
          { name: 'Hot Links', desc: 'two', price: 9 },
        ],
      },
      {
        name: 'Sides',
        note: 'Small 4.50 · Large 8',
        items: [
          { name: 'Mac & Cheese', price: 4.5 },
          { name: 'Collard Greens', price: 4.5 },
          { name: 'Coleslaw', price: 4.5 },
          { name: 'Pit Beans', price: 4.5 },
        ],
      },
      { name: 'Sweet', items: [{ name: 'Banana Pudding', price: 6 }] },
    ],
  },
  {
    id: 'olive',
    restaurant: 'Olive & Thyme',
    tagline: 'Greek taverna',
    layout: 'twocol',
    font: { head: 'Marcellus', body: 'Montserrat' },
    paper: '#f7fafc',
    ink: '#0d2c54',
    accent: '#0d5ea8',
    fmt: 'plain',
    photo: { rotX: 5, rotZ: 3, blur: 2.4, glare: 0.15, bg: 'linen', width: 900 },
    hard: 'Out-of-focus photo of a two-column menu',
    sections: [
      {
        name: 'Mezze',
        items: [
          { name: 'Hummus', price: 9 },
          { name: 'Tzatziki', price: 8 },
          { name: 'Spanakopita', price: 11 },
          { name: 'Grilled Halloumi', price: 12 },
          { name: 'Dolmades', price: 10 },
        ],
      },
      {
        name: 'Mains',
        items: [
          { name: 'Lamb Gyro Plate', price: 19 },
          { name: 'Chicken Souvlaki', price: 18 },
          { name: 'Moussaka', price: 21 },
          { name: 'Grilled Octopus', price: 24, smudge: 'glare' },
        ],
      },
      {
        name: 'Sweets',
        items: [
          { name: 'Baklava', price: 7 },
          { name: 'Loukoumades', desc: 'honey, walnuts', price: 8 },
        ],
      },
    ],
  },
  {
    id: 'basil',
    restaurant: 'Golden Basil',
    tagline: 'Thai street kitchen',
    layout: 'classic',
    font: { head: 'Abril Fatface', body: 'Poppins' },
    paper: '#fff4d6',
    ink: '#2d1b00',
    accent: '#2f7d32',
    fmt: 'dollarsRound',
    photo: { rotX: 2, rotZ: 1, blur: 0.5, glare: 0, shade: 0.45, bg: 'wood', width: 1250 },
    hard: 'Hard shadow across half the page; protein choices as add-ons',
    sections: [
      {
        name: 'Noodles & Curries',
        note: 'Choose chicken, tofu or veggie · beef +2 · shrimp +4',
        items: [
          { name: 'Pad Thai', price: 15 },
          { name: 'Pad See Ew', price: 15 },
          { name: 'Drunken Noodles', price: 16 },
          { name: 'Green Curry', price: 16 },
          { name: 'Massaman Curry', price: 17 },
        ],
      },
      {
        name: 'Starters & Soups',
        items: [
          { name: 'Tom Kha Soup', price: 9 },
          { name: 'Tom Yum Soup', price: 9 },
          { name: 'Fresh Rolls', price: 8 },
          { name: 'Crispy Spring Rolls', price: 7 },
          { name: 'Papaya Salad', price: 11 },
        ],
      },
      {
        name: 'Sweet & Drinks',
        items: [
          { name: 'Mango Sticky Rice', price: 9 },
          { name: 'Thai Iced Tea', price: 5 },
        ],
      },
    ],
  },
  {
    id: 'brickyard',
    restaurant: 'Brickyard Pizza Co.',
    tagline: 'Slices · pies · wings',
    layout: 'sizes',
    sizes: ['10"', '14"', '18"'],
    font: { head: 'Alfa Slab One', body: 'Archivo' },
    paper: '#fff',
    ink: '#1b1b1b',
    accent: '#c1121f',
    fmt: 'plain',
    photo: { rotX: 8, rotZ: -2.5, blur: 0.6, glare: 0.2, bg: 'formica', width: 1250 },
    hard: 'A price table with three size columns',
    sections: [
      {
        name: 'Pizzas',
        items: [
          { name: 'Cheese', price: 12, options: [{ name: '14"', price: 17 }, { name: '18"', price: 22 }] },
          { name: 'Pepperoni', price: 14, options: [{ name: '14"', price: 19 }, { name: '18"', price: 24 }] },
          { name: 'Veggie', price: 15, options: [{ name: '14"', price: 20 }, { name: '18"', price: 25 }] },
          { name: 'Meat Lovers', price: 17, options: [{ name: '14"', price: 23 }, { name: '18"', price: 28 }] },
          { name: 'BBQ Chicken', price: 16, options: [{ name: '14"', price: 22 }, { name: '18"', price: 27 }] },
        ],
      },
      {
        name: 'Extras',
        items: [
          { name: 'Wings', desc: 'eight, buffalo or BBQ', price: 12 },
          { name: 'Garlic Knots', price: 6 },
          { name: 'Caesar Salad', price: 9 },
        ],
      },
    ],
  },
  {
    id: 'pho',
    restaurant: 'Phở Saigon Corner',
    tagline: 'Bone broth · 12 hours',
    layout: 'pricecol',
    numbered: true,
    font: { head: 'Be Vietnam Pro', body: 'Be Vietnam Pro' },
    paper: '#fdfcf7',
    ink: '#0b3d2e',
    accent: '#c0392b',
    fmt: 'cents',
    photo: { rotX: 10, rotZ: 2, blur: 0.6, glare: 0.18, bg: 'steel', width: 1250 },
    hard: 'Item numbers (P1, V2) next to prices; Vietnamese diacritics',
    sections: [
      {
        name: 'Phở',
        note: 'Small / Large',
        items: [
          { code: 'P1', name: 'Phở Tái', desc: 'rare steak', price: 13.5, options: [{ name: 'Large', price: 15.5 }] },
          { code: 'P2', name: 'Phở Chín', desc: 'well-done brisket', price: 13.5, options: [{ name: 'Large', price: 15.5 }] },
          { code: 'P3', name: 'Phở Đặc Biệt', desc: 'house special', price: 15.5, options: [{ name: 'Large', price: 17.5 }] },
          { code: 'P4', name: 'Phở Gà', desc: 'chicken', price: 13, options: [{ name: 'Large', price: 15 }] },
        ],
      },
      {
        name: 'Rice & Vermicelli',
        items: [
          { code: 'V1', name: 'Bún Thịt Nướng', desc: 'grilled pork, vermicelli', price: 14.95 },
          { code: 'V2', name: 'Cơm Tấm', desc: 'broken rice, pork chop', price: 15.95 },
        ],
      },
      {
        name: 'Appetizers & Drinks',
        items: [
          { code: 'A1', name: 'Gỏi Cuốn', desc: 'fresh spring rolls', price: 7.5 },
          { code: 'A2', name: 'Chả Giò', desc: 'fried egg rolls', price: 8 },
          { code: 'D1', name: 'Cà Phê Sữa Đá', desc: 'iced coffee', price: 5.5 },
          { code: 'D2', name: 'Trà Thái', desc: 'Thai iced tea', price: 5 },
        ],
      },
    ],
  },
  {
    id: 'harbor',
    restaurant: 'Harbor Fish Shack',
    tagline: 'Off the boat',
    layout: 'below',
    font: { head: 'Rye', body: 'Merriweather' },
    paper: '#eef5f7',
    ink: '#0f2b3d',
    accent: '#1b6f8f',
    fmt: 'dollars',
    photo: { rotX: 10, rotZ: -6, blur: 0.6, glare: 0.4, bg: 'wood', width: 1250 },
    hard: 'Two market-price items; prices on their own line',
    sections: [
      {
        name: 'From the Raw Bar',
        items: [
          { name: 'Oysters', desc: 'half dozen, mignonette', price: null },
          { name: 'Clam Chowder', desc: 'cup or bowl', price: 6, options: [{ name: 'Bowl', price: 9 }] },
        ],
      },
      {
        name: 'Plates',
        items: [
          { name: 'Lobster Roll', desc: 'butter-toasted bun, chips', price: null },
          { name: 'Fish & Chips', desc: 'beer-battered cod', price: 18 },
          { name: 'Fried Clams', price: 24 },
          { name: 'Grilled Salmon', price: 26 },
          { name: 'Crab Cakes', price: 19, smudge: 'stain' },
        ],
      },
      {
        name: 'Sides & Sweet',
        items: [
          { name: 'Hush Puppies', price: 7 },
          { name: 'Key Lime Pie', price: 8 },
        ],
      },
    ],
  },
  {
    id: 'maple',
    restaurant: 'Maple & Main Bakery',
    tagline: 'Baked before sunrise',
    layout: 'grid',
    font: { head: 'Fraunces', body: 'Nunito' },
    paper: '#fdf2f4',
    ink: '#4a2c35',
    accent: '#b5446e',
    fmt: 'cents',
    photo: { rotX: 0, rotZ: 0, blur: 0.9, glare: 0, bg: 'none', width: 560 },
    hard: 'Low-resolution image (560 px wide)',
    sections: [
      {
        name: 'Bread',
        items: [
          { name: 'Sourdough Loaf', price: 9 },
          { name: 'Baguette', price: 4.5 },
        ],
      },
      {
        name: 'Pastry',
        items: [
          { name: 'Cinnamon Roll', price: 4.75 },
          { name: 'Pain au Chocolat', price: 4.5 },
          { name: 'Lemon Bar', price: 3.75 },
          { name: 'Chocolate Chip Cookie', price: 3 },
        ],
      },
      {
        name: 'Slices',
        items: [
          { name: 'Carrot Cake', price: 6.5 },
          { name: 'Quiche Lorraine', price: 7.5 },
          { name: 'Seasonal Galette', price: 6 },
        ],
      },
    ],
  },
  {
    id: 'seoul',
    restaurant: 'Seoul Bowl',
    tagline: 'Korean comfort food',
    layout: 'below',
    twoColumns: true,
    font: { head: 'Black Han Sans', body: 'Noto Sans KR' },
    paper: '#fffaf0',
    ink: '#1a1a1a',
    accent: '#d62828',
    fmt: 'plain',
    photo: { rotX: 12, rotZ: -3, blur: 0.7, glare: 0.2, bg: 'steel', width: 1250 },
    hard: 'Two columns with each price on the line under its description',
    sections: [
      {
        name: 'Bowls',
        items: [
          { name: 'Bibimbap', desc: 'seasoned vegetables, gochujang, egg', price: 15 },
          { name: 'Dolsot Bibimbap', desc: 'in a sizzling stone pot', price: 17 },
          { name: 'Bulgogi Rice Bowl', price: 16 },
          { name: 'Spicy Pork Bowl', price: 16, smudge: 'fold' },
          { name: 'Kimchi Fried Rice', desc: 'add fried egg +2', price: 13, options: [{ name: 'Add fried egg', price: 2 }] },
        ],
      },
      {
        name: 'Shareables',
        items: [
          { name: 'Korean Fried Chicken', desc: 'half 18 · whole 32', price: 18, options: [{ name: 'Whole', price: 32 }] },
          { name: 'Japchae', desc: 'glass noodles, vegetables', price: 14 },
          { name: 'Tteokbokki', desc: 'rice cakes, chili sauce', price: 12 },
          { name: 'Mandu', desc: 'six dumplings', price: 9 },
          { name: 'Kimchi', price: 4 },
        ],
      },
    ],
  },
];

module.exports = { menus };
