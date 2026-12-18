// The matching engine ties everything together:
//   request -> risk gate -> match against the book -> rest any leftover.
// Matching uses price-time priority: best price first, then oldest order.

import { OrderBook } from './orderBook.js';
import { State, createOrder, moveTo, addNote, applyFill, isActive } from './orderLifecycle.js';
import { formatPrice } from './format.js';

function pricesCross(incoming, resting) {
  return incoming.side === 'buy'
    ? incoming.price >= resting.price
    : incoming.price <= resting.price;
}

export class MatchingEngine {
  constructor(riskGate, openingPrice) {
    this.riskGate = riskGate;
    this.book = new OrderBook();
    this.orders = [];
    this.trades = [];
    this.openingPrice = openingPrice;
    this.lastTradePrice = null;
    this.nextOrderNumber = 1;
    this.nextTradeNumber = 1;
  }

  referencePrice() {
    return this.lastTradePrice ?? this.openingPrice;
  }

  findOrder(id) {
    return this.orders.find((order) => order.id === id) || null;
  }

  // request: { trader, side: 'buy' | 'sell', price (cents), quantity }
  submit(request, now = Date.now()) {
    const order = createOrder({ id: 'O' + this.nextOrderNumber++, ...request, time: now });
    this.orders.push(order);

    const verdict = this.riskGate.check(order, this.referencePrice(), now);
    if (!verdict.ok) {
      order.rejectRule = verdict.rule;
      moveTo(order, State.REJECTED, `${verdict.rule}: ${verdict.reason}`, now);
      return { order, trades: [] };
    }
    addNote(order, 'Passed risk checks', now);

    const trades = this.match(order, now);
    if (order.remaining > 0) {
      this.book.add(order);
      addNote(order, `Resting ${order.remaining} on the book at ${formatPrice(order.price)}`, now);
    }
    return { order, trades };
  }

  match(incoming, now) {
    const oppositeSide = incoming.side === 'buy' ? 'sell' : 'buy';
    const trades = [];

    while (incoming.remaining > 0) {
      const resting = this.book.bestOrder(oppositeSide);
      if (!resting || !pricesCross(incoming, resting)) break;

      // The resting order set the price, so the trade happens at its price.
      const quantity = Math.min(incoming.remaining, resting.remaining);
      const price = resting.price;
      const buy = incoming.side === 'buy' ? incoming : resting;
      const sell = incoming.side === 'buy' ? resting : incoming;

      const trade = {
        id: 'T' + this.nextTradeNumber++,
        price, quantity, time: now,
        buyOrderId: buy.id, sellOrderId: sell.id,
        buyer: buy.trader, seller: sell.trader,
        aggressorSide: incoming.side,
      };
      this.trades.push(trade);
      trades.push(trade);
      this.lastTradePrice = price;

      applyFill(resting, quantity, price, now);
      applyFill(incoming, quantity, price, now);
      if (resting.remaining === 0) this.book.remove(resting);
    }
    return trades;
  }

  cancel(orderId, now = Date.now()) {
    const order = this.findOrder(orderId);
    if (!order || !isActive(order)) return false;
    this.book.remove(order);
    moveTo(order, State.CANCELLED, `Cancelled with ${order.remaining} unfilled`, now);
    return true;
  }
}
