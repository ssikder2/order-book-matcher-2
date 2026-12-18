// The order book holds resting orders in two sorted lists of price levels.
//   bids: highest price first     asks: lowest price first
// Each level keeps its orders in arrival order (a FIFO queue), so the
// first order in the first level is always the one with best priority.

export class OrderBook {
  constructor() {
    this.bids = [];
    this.asks = [];
  }

  levelsFor(side) {
    return side === 'buy' ? this.bids : this.asks;
  }

  // True when price a is better than price b for this side.
  isBetter(side, a, b) {
    return side === 'buy' ? a > b : a < b;
  }

  add(order) {
    const levels = this.levelsFor(order.side);
    // Walk past every level whose price is better than the new order's price.
    let index = 0;
    while (index < levels.length && this.isBetter(order.side, levels[index].price, order.price)) {
      index++;
    }
    if (index < levels.length && levels[index].price === order.price) {
      levels[index].orders.push(order); // same price: join the back of the queue
    } else {
      levels.splice(index, 0, { price: order.price, orders: [order] });
    }
  }

  remove(order) {
    const levels = this.levelsFor(order.side);
    const index = levels.findIndex((level) => level.price === order.price);
    if (index === -1) return;
    const level = levels[index];
    level.orders = level.orders.filter((resting) => resting !== order);
    if (level.orders.length === 0) levels.splice(index, 1);
  }

  bestOrder(side) {
    const levels = this.levelsFor(side);
    return levels.length > 0 ? levels[0].orders[0] : null;
  }

  bestPrice(side) {
    const levels = this.levelsFor(side);
    return levels.length > 0 ? levels[0].price : null;
  }

  // Summary of the top levels for the ladder view.
  depth(side, count) {
    return this.levelsFor(side).slice(0, count).map((level) => ({
      price: level.price,
      quantity: level.orders.reduce((sum, order) => sum + order.remaining, 0),
      orderCount: level.orders.length,
    }));
  }
}
