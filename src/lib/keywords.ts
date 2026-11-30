// The built-in keyword list: merchants and plain words that say what a purchase was, keyed by
// the name of one of the starting categories (see create_household in the migration).
//
// Written the way people type them; categorize.ts normalizes both sides the same way, so
// "Trader Joe's", "trader joes" and "TRADER JOE'S" all match. A word also matches its plural
// ("movie" matches "movies"). When several keywords match a note, the longest one wins, so a
// more specific phrase ("uber eats", "gas bill") can override a shorter one ("uber", "gas").
//
// Left out on purpose: words that mean different things to different people ("subway", "ross",
// "delta", "max"). Household rules and, later, the AI step handle those.

export const BUILTIN_KEYWORDS: Record<string, string[]> = {
  Groceries: [
    'groceries', 'grocery', 'grocery store', 'supermarket', 'farmers market', 'produce',
    'milk', 'eggs', 'bread',
    "trader joe's", 'whole foods', 'safeway', 'kroger', 'aldi', 'costco', 'publix', 'wegmans',
    'heb', 'h-e-b', 'sprouts', 'food lion', 'stop & shop', 'stop and shop', 'meijer', 'albertsons',
    'vons', 'ralphs', 'instacart', "sam's club", "bj's", 'fresh market', 'winco', 'smiths',
    'harris teeter', 'hannaford', 'shoprite', 'piggly wiggly', 'lidl', 'save a lot', 'market basket',
  ],
  'Dining Out': [
    'restaurant', 'dinner', 'lunch', 'breakfast', 'brunch', 'takeout', 'take out', 'take-out',
    'happy hour', 'drinks', 'cocktails', 'pub', 'brewery', 'diner', 'bistro', 'food truck',
    'pizza', 'sushi', 'taco', 'burger', 'ramen', 'pho', 'bbq', 'wings', 'thai food',
    'chinese food', 'indian food', 'mexican food',
    'doordash', 'door dash', 'uber eats', 'ubereats', 'grubhub', 'postmates', 'seamless',
    "mcdonald's", 'chick-fil-a', 'chickfila', 'chipotle', 'panera', "wendy's", 'taco bell', 'kfc',
    'five guys', 'shake shack', 'in-n-out', 'sweetgreen', 'cava', 'panda express', "domino's",
    'pizza hut', "papa john's", "applebee's", "denny's", 'ihop', 'cheesecake factory',
    'jersey mikes', 'jimmy johns', 'popeyes', 'arbys', 'sonic', 'qdoba', 'noodles',
  ],
  Coffee: [
    'coffee', 'latte', 'cappuccino', 'espresso', 'americano', 'cold brew', 'mocha', 'macchiato',
    'cafe', 'tea', 'chai', 'matcha', 'boba', 'bubble tea',
    'starbucks', 'dunkin', "dunkin'", "peet's", 'tim hortons', 'blue bottle', 'philz',
    'dutch bros', 'caribou', 'coffee bean',
  ],
  Transportation: [
    'uber', 'lyft', 'taxi', 'cab', 'bus', 'train', 'metro', 'transit', 'parking', 'toll',
    'bart', 'caltrain', 'metrocard', 'clipper', 'ventra', 'car wash', 'oil change', 'mechanic',
    'car repair', 'tire', 'dmv', 'car registration', 'scooter',
  ],
  Gas: [
    'gas', 'gasoline', 'fuel', 'fill up', 'costco gas', 'gas station',
    'shell', 'chevron', 'exxon', 'mobil', 'exxonmobil', 'bp', 'arco', 'sunoco', 'valero', 'citgo',
    'speedway', 'wawa', 'sheetz', 'quiktrip', 'circle k', 'phillips 66', 'conoco',
    'ev charging', 'supercharger', 'supercharging',
  ],
  Shopping: [
    'amazon', 'target', 'walmart', 'best buy', 'clothes', 'clothing', 'shoes', 'shirt', 'jeans',
    'dress', 'jacket', 'sweater', 'nordstrom', "macy's", 'tj maxx', 'marshalls', 'old navy',
    'gap', 'zara', 'h&m', 'uniqlo', 'nike', 'adidas', 'etsy', 'ebay', 'apple store',
    'electronics', 'headphones', 'book', 'barnes & noble', 'barnes and noble', 'kohls',
    'dicks sporting goods', 'rei', 'lululemon', 'shein', 'temu', 'mall',
  ],
  Entertainment: [
    'movie', 'cinema', 'theater', 'theatre', 'concert', 'museum', 'bowling', 'video game',
    'game', 'steam', 'playstation', 'xbox', 'nintendo', 'ticketmaster', 'stubhub', 'amc',
    'regal', 'festival', 'comedy', 'zoo', 'arcade', 'mini golf', 'karaoke', 'escape room',
    'broadway', 'live music',
  ],
  Subscriptions: [
    'subscription', 'netflix', 'hulu', 'spotify', 'disney plus', 'disney+', 'hbo', 'hbo max',
    'youtube premium', 'youtube tv', 'apple music', 'apple tv', 'icloud', 'google one',
    'amazon prime', 'prime video', 'audible', 'patreon', 'dropbox', 'paramount', 'peacock',
    'new york times', 'nyt', 'substack', 'chatgpt', 'adobe', 'microsoft 365', 'xbox game pass',
    'playstation plus', 'kindle unlimited', 'sirius', 'siriusxm',
  ],
  'Bills & Utilities': [
    'rent', 'mortgage', 'electric', 'electricity', 'electric bill', 'power bill', 'water bill',
    'gas bill', 'internet', 'wifi', 'comcast', 'xfinity', 'verizon', 'at&t', 't-mobile',
    'tmobile', 'spectrum', 'phone bill', 'cell phone', 'utilities', 'utility', 'trash',
    'insurance', 'car insurance', 'renters insurance', 'pg&e', 'con ed', 'coned', 'hoa',
    'sewer', 'cable bill',
  ],
  Health: [
    'pharmacy', 'cvs', 'walgreens', 'rite aid', 'doctor', 'dentist', 'copay', 'co-pay',
    'prescription', 'medicine', 'urgent care', 'hospital', 'therapy', 'therapist', 'vitamin',
    'gym', 'yoga', 'pilates', 'fitness', 'glasses', 'contacts', 'contact lenses', 'optometrist',
    'eye exam', 'advil', 'tylenol', 'ibuprofen', 'physical therapy', 'chiropractor', 'lab test',
    'peloton', 'climbing gym', 'planet fitness', 'equinox', 'crossfit',
  ],
  'Personal Care': [
    'haircut', 'hair cut', 'salon', 'barber', 'nails', 'manicure', 'pedicure', 'nail salon',
    'spa', 'massage', 'sephora', 'ulta', 'makeup', 'shampoo', 'conditioner', 'skincare',
    'toiletries', 'waxing', 'deodorant', 'toothpaste', 'razor', 'facial', 'lotion',
  ],
  Household: [
    'home depot', "lowe's", 'ikea', 'bed bath', 'cleaning supplies', 'detergent', 'laundry',
    'paper towels', 'toilet paper', 'furniture', 'hardware', 'hardware store', 'light bulbs',
    'batteries', 'dish soap', 'trash bags', 'pet food', 'dog food', 'cat food', 'cat litter',
    'chewy', 'petco', 'petsmart', 'vet', 'dry cleaning', 'plants', 'garden center', 'ace hardware',
    'wayfair', 'home goods', 'homegoods', 'cookware', 'mattress', 'bedding',
  ],
  Gifts: [
    'gift', 'present', 'birthday gift', 'birthday present', 'wedding gift', 'baby shower',
    'donation', 'charity', 'flowers', 'gift card', 'gift wrap',
  ],
  Travel: [
    'flight', 'airline', 'airfare', 'plane ticket', 'hotel', 'airbnb', 'vrbo', 'motel', 'hostel',
    'rental car', 'car rental', 'hertz', 'avis', 'southwest', 'jetblue', 'alaska airlines',
    'american airlines', 'united airlines', 'delta airlines', 'expedia', 'booking.com',
    'luggage', 'baggage', 'baggage fee', 'resort', 'cruise', 'vacation', 'amtrak', 'passport',
    'tsa precheck', 'global entry',
  ],
};
