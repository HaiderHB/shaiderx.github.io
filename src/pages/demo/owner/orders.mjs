// A fictional order history for Nonna Rosa's Trattoria (the hero sample) and the win-back audience
// computed from it in code. Deterministic (seeded), so the page, the API and the recorded example all
// see the same ~200 orders. No real people: names are made up, contacts are never shown.

export const TODAY = '2026-11-30';
export const LAPSED_DAYS = 45;

// The trattoria's menu as the eval's gold list prints it (the order history only uses these items)
export const MENU_ITEMS = [
  { name: 'Arancini', price: 12, course: 'starter' },
  { name: 'Burrata', price: 16, course: 'starter' },
  { name: 'Calamari Fritti', price: 15, course: 'starter' },
  { name: 'Insalata Rosa', price: 13, course: 'starter' },
  { name: 'Cacio e Pepe', price: 19, course: 'main' },
  { name: 'Rigatoni alla Vodka', price: 21, course: 'main' },
  { name: 'Tagliatelle Bolognese', price: 23, course: 'main' },
  { name: 'Lasagna della Nonna', price: 24, course: 'main' },
  { name: 'Margherita', price: 16, course: 'main' },
  { name: 'Diavola', price: 19, course: 'main' },
  { name: 'Funghi', price: 18, course: 'main' },
  { name: 'Chicken Parmigiana', price: 27, course: 'main' },
  { name: 'Branzino', price: 34, course: 'main' },
  { name: 'Tiramisu', price: 10, course: 'dessert' },
  { name: 'Cannoli', price: 9, course: 'dessert' },
];

const FIRST = [
  'Maya', 'Jordan', 'Priya', 'Luis', 'Hannah', 'Theo', 'Aisha', 'Marco', 'Grace', 'Daniel', 'Sofia', 'Ethan',
  'Nadia', 'Owen', 'Chloe', 'Samir', 'Elena', 'Ben', 'Rosa', 'Kenji', 'Ava', 'Isaac', 'Leah', 'Mateo',
  'Zoe', 'Caleb', 'Ines', 'Noah', 'Ruby', 'Omar', 'Clara', 'Felix', 'Mira', 'Diego', 'Tess', 'Arjun',
  'Lena', 'Hugo', 'Nora', 'Eli', 'Yara', 'Jonah', 'Lucia', 'Simon', 'Ivy', 'Rafael', 'June', 'Malik',
  'Frida', 'Cole', 'Amara', 'Paolo', 'Sage', 'Wes', 'Dalia', 'Reid', 'Kira', 'Tomas', 'Bea', 'Ari',
  'Lila', 'Gabe', 'Esme', 'Rhys',
];
const INITIAL = 'ABCDEFGHJKLMNPRSTVW';

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const DAY = 86400000;
const toDate = ms => new Date(ms).toISOString().slice(0, 10);
const daysBetween = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / DAY);

/** ~200 orders from 64 customers, 2026-05-04 to 2026-11-29. */
export function makeOrders(seed = 1980) {
  const random = rng(seed);
  const pick = list => list[Math.floor(random() * list.length)];
  const start = Date.parse('2026-05-04');
  const end = Date.parse('2026-11-29');
  const orders = [];
  FIRST.forEach((first, index) => {
    const id = `c${String(index + 1).padStart(2, '0')}`;
    const name = `${first} ${INITIAL[Math.floor(random() * INITIAL.length)]}.`;
    const roll = random();
    const kind = roll < 0.3 ? 'regular' : roll < 0.65 ? 'occasional' : 'once';
    const count = kind === 'regular' ? 5 + Math.floor(random() * 4) : kind === 'occasional' ? 2 + Math.floor(random() * 2) : 1;
    // about half the customers drift away: their orders stop well before today
    const churned = random() < 0.4;
    const lastPossible = churned ? end - (50 + Math.floor(random() * 70)) * DAY : end;
    const span = (lastPossible - start) * (0.45 + random() * 0.55);
    const first0 = lastPossible - span;
    const favourite = pick(MENU_ITEMS.filter(item => item.course === 'main'));
    for (let n = 0; n < count; n += 1) {
      const at = count === 1 ? first0 + random() * span : first0 + (span * n) / (count - 1);
      const items = [favourite.name];
      if (random() < 0.55) items.push(pick(MENU_ITEMS.filter(item => item.course === 'starter')).name);
      if (random() < 0.5) items.push(pick(MENU_ITEMS.filter(item => item.course === 'main')).name);
      if (random() < 0.4) items.push(pick(MENU_ITEMS.filter(item => item.course === 'dessert')).name);
      const total = items.reduce((sum, item) => sum + MENU_ITEMS.find(m => m.name === item).price, 0);
      orders.push({
        id: `o${orders.length + 1}`,
        customerId: id,
        customer: name,
        date: toDate(Math.min(at, end)),
        items,
        total,
        channel: random() < 0.62 ? 'pickup' : 'delivery',
        sms: random() < 0.78, // opted in to texts at checkout
      });
    }
  });
  return orders.sort((a, b) => a.date.localeCompare(b.date));
}

export const SEGMENTS = {
  regulars: { label: 'Regulars gone quiet', rule: '4+ orders, none in 45+ days' },
  occasional: { label: 'Came back once or twice', rule: '2-3 orders, none in 45+ days' },
  once: { label: 'Tried us once', rule: '1 order, 45+ days ago' },
};

function topItems(orders, n = 3) {
  const counts = new Map();
  for (const order of orders) for (const item of order.items) counts.set(item, (counts.get(item) || 0) + 1);
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, n)
    .map(([name, count]) => ({ name, count }));
}

/** The win-back audience, computed in code: customers, lapsed, and three segments with stats. */
export function winBackAudience(orders = makeOrders(), today = TODAY) {
  const byCustomer = new Map();
  for (const order of orders) {
    if (!byCustomer.has(order.customerId)) byCustomer.set(order.customerId, []);
    byCustomer.get(order.customerId).push(order);
  }
  const customers = [...byCustomer.entries()].map(([id, list]) => {
    const last = list[list.length - 1];
    const spend = list.reduce((sum, order) => sum + order.total, 0);
    const favourite = topItems(list, 1)[0]?.name;
    return {
      id,
      name: last.customer,
      orders: list.length,
      spend,
      avgTicket: spend / list.length,
      lastOrder: last.date,
      daysSince: daysBetween(last.date, today),
      favourite,
      sms: last.sms,
      list,
    };
  });
  const lapsed = customers.filter(customer => customer.daysSince >= LAPSED_DAYS);
  const segmentOf = customer => (customer.orders >= 4 ? 'regulars' : customer.orders >= 2 ? 'occasional' : 'once');
  const segments = Object.keys(SEGMENTS).map(id => {
    const members = lapsed.filter(customer => segmentOf(customer) === id);
    const spend = members.reduce((sum, customer) => sum + customer.spend, 0);
    const orderCount = members.reduce((sum, customer) => sum + customer.orders, 0);
    const avg = (key, list = members) => (list.length ? list.reduce((sum, c) => sum + c[key], 0) / list.length : 0);
    // what they used to spend in a month, at their own pace, if they came back
    const monthly = members.reduce((sum, customer) => {
      const first = customer.list[0].date;
      const months = Math.max(1, daysBetween(first, customer.lastOrder) / 30);
      return sum + (customer.orders > 1 ? customer.spend / months : customer.spend / 3);
    }, 0);
    return {
      id,
      ...SEGMENTS[id],
      customers: members.length,
      sms: members.filter(customer => customer.sms).length,
      email: members.length,
      orders: orderCount,
      avgTicket: Math.round(avg('avgTicket') * 100) / 100,
      avgDaysSince: Math.round(avg('daysSince')),
      lifetimeSpend: Math.round(spend),
      monthlyAtStake: Math.round(monthly),
      topItems: topItems(members.flatMap(customer => customer.list)),
      sample: members[0] ? { name: members[0].name.split(' ')[0], favourite: members[0].favourite } : null,
    };
  });
  return {
    today,
    orders: orders.length,
    customers: customers.length,
    active: customers.length - lapsed.length,
    lapsed: lapsed.length,
    segments,
  };
}
