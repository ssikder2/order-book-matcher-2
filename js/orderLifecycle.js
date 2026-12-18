// The order lifecycle is a small state machine. Every change of state is
// checked against ALLOWED_MOVES and written to the order's history.

import { formatPrice } from './format.js';

export const State = Object.freeze({
  NEW: 'New',
  PARTIAL: 'Partially Filled',
  FILLED: 'Filled',
  CANCELLED: 'Cancelled',
  REJECTED: 'Rejected',
});

// Filled, Cancelled and Rejected are final: nothing can follow them.
const ALLOWED_MOVES = {
  [State.NEW]: [State.PARTIAL, State.FILLED, State.CANCELLED, State.REJECTED],
  [State.PARTIAL]: [State.PARTIAL, State.FILLED, State.CANCELLED],
  [State.FILLED]: [],
  [State.CANCELLED]: [],
  [State.REJECTED]: [],
};

export function createOrder({ id, trader, side, price, quantity, time }) {
  const order = {
    id, trader, side, price, quantity,
    remaining: quantity,
    filled: 0,
    state: State.NEW,
    rejectRule: null,
    createdAt: time,
    history: [],
  };
  addNote(order, `Received: ${side} ${quantity} @ ${formatPrice(price)}`, time);
  return order;
}

export function moveTo(order, nextState, note, time) {
  if (!ALLOWED_MOVES[order.state].includes(nextState)) {
    throw new Error(`Illegal move ${order.state} -> ${nextState} for ${order.id}`);
  }
  order.state = nextState;
  order.history.push({ time, state: nextState, note });
}

// A history entry that does not change the state (e.g. "passed risk checks").
export function addNote(order, note, time) {
  order.history.push({ time, state: order.state, note });
}

export function applyFill(order, quantity, price, time) {
  order.remaining -= quantity;
  order.filled += quantity;
  const next = order.remaining === 0 ? State.FILLED : State.PARTIAL;
  moveTo(order, next, `Filled ${quantity} @ ${formatPrice(price)}, ${order.remaining} left`, time);
}

export function isActive(order) {
  return order.state === State.NEW || order.state === State.PARTIAL;
}
