// Made-up sample data for a fictional stock called ACME trading around $50.
// All traders and orders are invented. Prices are in whole cents.

export const SYMBOL = 'ACME';
export const OPENING_PRICE = 5000; // $50.00
export const TRADERS = ['Ada', 'Basil', 'Cleo'];

// Ten bids from $49.95 down and ten asks from $50.05 up. None of them cross,
// so the book starts out calm with a 10-cent spread.
export function seedOrders() {
  const sizes = [100, 250, 150, 300, 200, 120, 400, 180, 220, 350];
  const orders = [];
  for (let step = 0; step < 10; step++) {
    orders.push({ trader: TRADERS[step % 3], side: 'buy', price: 4995 - step * 5, quantity: sizes[step] });
    orders.push({ trader: TRADERS[(step + 1) % 3], side: 'sell', price: 5005 + step * 5, quantity: sizes[9 - step] });
  }
  return orders;
}

// A scripted stream of 30 orders. `delay` is how many milliseconds to wait
// before sending each one. Cleo's burst of 8 quick orders trips the rate
// limit, and a few oversized or far-away orders trip the other rules.
export const REPLAY_SCRIPT = [
  { delay: 300, trader: 'Ada', side: 'buy', price: 5005, quantity: 150 },
  { delay: 300, trader: 'Basil', side: 'sell', price: 4995, quantity: 80 },
  { delay: 300, trader: 'Cleo', side: 'buy', price: 5010, quantity: 300 },
  { delay: 300, trader: 'Ada', side: 'sell', price: 5000, quantity: 200 },
  { delay: 300, trader: 'Basil', side: 'buy', price: 5000, quantity: 120 },
  { delay: 300, trader: 'Basil', side: 'sell', price: 4990, quantity: 5000 }, // too big
  { delay: 300, trader: 'Ada', side: 'buy', price: 4998, quantity: 100 },
  // Cleo's rapid-fire burst: 8 orders 30 ms apart, the limit is 5 per second.
  { delay: 1200, trader: 'Cleo', side: 'buy', price: 4996, quantity: 20 },
  { delay: 30, trader: 'Cleo', side: 'sell', price: 5012, quantity: 20 },
  { delay: 30, trader: 'Cleo', side: 'buy', price: 4996, quantity: 20 },
  { delay: 30, trader: 'Cleo', side: 'sell', price: 5012, quantity: 20 },
  { delay: 30, trader: 'Cleo', side: 'buy', price: 4996, quantity: 20 },
  { delay: 30, trader: 'Cleo', side: 'sell', price: 5012, quantity: 20 },
  { delay: 30, trader: 'Cleo', side: 'buy', price: 4996, quantity: 20 },
  { delay: 30, trader: 'Cleo', side: 'sell', price: 5012, quantity: 20 },
  { delay: 400, trader: 'Basil', side: 'sell', price: 6000, quantity: 100 }, // far from last trade
  { delay: 300, trader: 'Ada', side: 'buy', price: 5020, quantity: 400 }, // sweeps several asks
  { delay: 300, trader: 'Basil', side: 'sell', price: 4980, quantity: 350 }, // sweeps several bids
  { delay: 400, trader: 'Cleo', side: 'buy', price: 5002, quantity: 60 },
  { delay: 300, trader: 'Ada', side: 'sell', price: 5003, quantity: 90 },
  { delay: 300, trader: 'Basil', side: 'buy', price: 4500, quantity: 100 }, // far from last trade
  { delay: 300, trader: 'Cleo', side: 'sell', price: 5000, quantity: 2500 }, // too big
  { delay: 300, trader: 'Ada', side: 'buy', price: 5003, quantity: 90 },
  { delay: 300, trader: 'Basil', side: 'sell', price: 4997, quantity: 150 },
  { delay: 300, trader: 'Cleo', side: 'buy', price: 5010, quantity: 250 },
  { delay: 300, trader: 'Ada', side: 'sell', price: 4995, quantity: 200 },
  { delay: 300, trader: 'Basil', side: 'buy', price: 5000, quantity: 75 },
  { delay: 300, trader: 'Cleo', side: 'sell', price: 5000, quantity: 75 },
  { delay: 300, trader: 'Ada', side: 'buy', price: 5025, quantity: 500 },
  { delay: 300, trader: 'Basil', side: 'sell', price: 4975, quantity: 500 },
];
