// Pre-trade risk gate: every order passes through these rules, in order,
// before it can touch the book. The first rule that fails rejects it.

import { formatPrice } from './format.js';

export const DEFAULT_LIMITS = {
  maxQuantity: 1000,
  maxOrdersPerSecond: 5,
  maxPriceDistancePercent: 5,
};

const ONE_SECOND = 1000;

function reject(rule, reason) {
  return { ok: false, rule, reason };
}

export class RiskGate {
  constructor(limits = DEFAULT_LIMITS) {
    this.limits = { ...limits };
    this.recentOrderTimes = new Map(); // trader -> timestamps inside the last second
  }

  setLimit(name, value) {
    this.limits[name] = value;
  }

  // referencePrice is the last trade price (or the opening price before any trade).
  check(order, referencePrice, now) {
    const ordersThisSecond = this.recordAttempt(order.trader, now);
    const limits = this.limits;

    if (!Number.isInteger(order.quantity) || order.quantity < 1 || !(order.price > 0)) {
      return reject('Valid order', 'Quantity must be a whole number above 0 and price must be above $0');
    }
    if (order.quantity > limits.maxQuantity) {
      return reject('Max order size', `Quantity ${order.quantity} is above the limit of ${limits.maxQuantity}`);
    }
    if (ordersThisSecond > limits.maxOrdersPerSecond) {
      return reject('Order rate',
        `${ordersThisSecond} orders from ${order.trader} in the last second (limit ${limits.maxOrdersPerSecond})`);
    }
    if (referencePrice) {
      const distance = (Math.abs(order.price - referencePrice) / referencePrice) * 100;
      if (distance > limits.maxPriceDistancePercent) {
        return reject('Price band',
          `${formatPrice(order.price)} is ${distance.toFixed(1)}% away from ${formatPrice(referencePrice)} (limit ${limits.maxPriceDistancePercent}%)`);
      }
    }
    return { ok: true };
  }

  // Counts every attempt, including ones that end up rejected, so a trader
  // cannot get around the limit by spamming bad orders.
  recordAttempt(trader, now) {
    const previous = this.recentOrderTimes.get(trader) || [];
    const stillRecent = previous.filter((time) => now - time < ONE_SECOND);
    stillRecent.push(now);
    this.recentOrderTimes.set(trader, stillRecent);
    return stillRecent.length;
  }
}
