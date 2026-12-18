# Tape & Book

A browser playground for a **price-time-priority order book**. You send buy and sell limit orders for a made-up stock called ACME and watch them match into trades. Each order moves through its lifecycle states, and a pre-trade risk gate rejects bad orders before they reach the book.

Inspired by problems in electronic trading infrastructure. All traders, orders and prices are invented.

**Live:** https://ssikder2.github.io/order-book-matcher-2/

## What you can do

- **Submit limit orders** (trader, side, price, quantity) and see them fill or rest on the bid/ask ladder. Click a price in the ladder to copy it into the form.
- **Follow an order's lifecycle.** Click any order to see its full history: received, passed or failed risk checks, each fill, and when it rested or was cancelled. Orders that are still live can be cancelled from there.
- **Tune the risk gate:** maximum order size, maximum orders per second per trader, and the largest allowed distance (in %) from the last trade. A rejected order shows which rule it broke.
- **Replay** a scripted stream of 30 orders. It includes sweeps across several price levels, two oversized orders, two orders priced far from the market, and a burst of 8 rapid-fire orders from one trader that hits the rate limit.

## How it works

```
 order request
      │
      ▼
 ┌─────────────┐  fail   ┌──────────────────────────────┐
 │  Risk gate  │───────▶ │ state: Rejected (+ rule name) │
 └─────────────┘         └──────────────────────────────┘
      │ pass
      ▼
 ┌─────────────────────────────────────────┐
 │ Matching loop                           │
 │  while order has quantity left:         │
 │    best = first order at best opposite  │
 │           price level                   │
 │    if prices don't cross: stop          │
 │    trade min(qty) at best's price       │
 │    update both orders' states           │
 └─────────────────────────────────────────┘
      │ quantity left?
      ▼
 rest on the book (back of the queue at its price)
```

### The book (`js/orderBook.js`)
Each side is a sorted list of price levels: bids from highest to lowest, asks from lowest to highest. Each level holds a plain array of orders in arrival order. That gives price-time priority with no extra bookkeeping: the best order is always `levels[0].orders[0]`. A new order walks the list to find where its price belongs and either joins the back of an existing level or inserts a new level there.

### Matching (`js/matchingEngine.js`)
An incoming order matches as long as it crosses the best opposite price (a buy at or above the best ask, a sell at or below the best bid). Each trade happens at the **resting** order's price, for the smaller of the two remaining quantities. Fully filled resting orders are removed. Anything left of the incoming order rests on the book.

### Lifecycle (`js/orderLifecycle.js`)
A small state machine with an explicit table of allowed moves:

```
New ──▶ Partially Filled ──▶ Filled
 │            │
 │            └──────────▶ Cancelled
 ├──▶ Filled
 ├──▶ Cancelled
 └──▶ Rejected
```
Filled, Cancelled and Rejected are final. Any move not in the table throws an error, so a bug cannot quietly put an order into an impossible state. Every move is added to the order's history with a timestamp and a note.

### Risk gate (`js/riskGate.js`)
Rules run in a fixed order, and the first one that fails rejects the order:
1. **Valid order:** quantity is a whole number above 0 and price is above 0.
2. **Max order size:** quantity ≤ the limit.
3. **Order rate:** the trader's attempts in the last 1,000 ms ≤ the limit. Rejected attempts count too, so a trader can't get around the limit by spamming bad orders.
4. **Price band:** the distance from the last trade price (or the $50.00 opening price before the first trade) is within the allowed percentage.

### Other files
- `js/sampleData.js`: 20 starting orders from three fictional traders, plus the 30-order replay script with a delay for each order.
- `js/format.js`: price and time formatting. Prices are stored as whole cents to avoid floating-point rounding errors.
- `js/app.js`: the UI. It reads the controls, calls the engine and redraws the page. There's no trading logic in it.

## Running it

Open `index.html` in a browser. Because it uses ES modules, some browsers block it when opened from `file://`. In that case, serve the folder with any static server (for example `python3 -m http.server`) or use the live GitHub Pages link. No build step, no dependencies, no network requests.

## Design decisions and tradeoffs

- **Sorted arrays instead of trees or heaps.** Inserting into a price level list is O(number of levels), which is fine for a few dozen levels and much easier to read. A production engine would use a balanced tree or a price-indexed array for O(log n) or O(1) access.
- **Cancelling filters the level's array** (O(orders at that level)). A real engine keeps an id → order map plus intrusive linked lists so it can cancel in O(1).
- **Integer cents** for all prices, so comparing and subtracting prices is always exact.
- **Real time for the rate limit.** The replay waits for real delays instead of faking timestamps, so the rate rule sees the same clock it would see live. The seed orders are dated one second apart in the past so they don't trip it.
- **The UI redraws everything** after each event. That's simple and fast enough at this size. A larger app would only update what changed.
- **Single-threaded and in memory.** There's no persistence, no networking and no concurrency, which keeps the focus on the algorithm.

## What I'd do next

- More order types: market, immediate-or-cancel, fill-or-kill, and order amendments (price change loses time priority, size decrease keeps it).
- Self-trade prevention, since a trader can currently trade with their own resting order.
- Per-trader position and notional limits in the risk gate.
- A small test page that runs the matching scenarios as assertions in the browser.
- Port the core to C++ or Python with the same interface and compare the two.

## Built with Claude Code

This project was built with [Claude Code](https://claude.com/claude-code) (AI-assisted) by Shams Sikder, who reviewed the design and the code.
