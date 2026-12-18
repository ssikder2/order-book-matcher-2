// UI layer: reads the controls, calls the engine, and redraws the page.
// All of the trading logic lives in the other modules.

import { MatchingEngine } from './matchingEngine.js';
import { RiskGate, DEFAULT_LIMITS } from './riskGate.js';
import { isActive } from './orderLifecycle.js';
import { formatPrice, formatTime, toCents } from './format.js';
import { TRADERS, OPENING_PRICE, seedOrders, REPLAY_SCRIPT } from './sampleData.js';

const LADDER_DEPTH = 8;
const TAPE_LENGTH = 40;

let engine = null;
let selectedOrderId = null;
let replayRunId = 0; // bumping this stops any replay that is still running

const byId = (id) => document.getElementById(id);

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

// "Partially Filled" -> "state-partially-filled"
function stateClass(state) {
  return 'state state-' + state.toLowerCase().replace(' ', '-');
}

// ---------- setup ----------

function readLimits() {
  const limits = {};
  for (const input of document.querySelectorAll('[data-limit]')) {
    limits[input.dataset.limit] = Number(input.value);
  }
  return limits;
}

function startFresh() {
  replayRunId++;
  byId('replay-button').disabled = false;
  byId('replay-button').textContent = '▶ Replay 30 orders';
  engine = new MatchingEngine(new RiskGate(readLimits()), OPENING_PRICE);
  // Seed orders get timestamps one second apart in the past, so they are
  // honest arrivals that do not trip the rate limit.
  const seeds = seedOrders();
  const now = Date.now();
  seeds.forEach((request, index) => engine.submit(request, now - (seeds.length - index) * 1000));
  selectedOrderId = null;
  showMessage('', '');
  render();
}

function setUpControls() {
  for (const trader of TRADERS) byId('input-trader').append(new Option(trader, trader));
  for (const [name, value] of Object.entries(DEFAULT_LIMITS)) byId('limit-' + name).value = value;

  for (const input of document.querySelectorAll('[data-limit]')) {
    input.addEventListener('change', () => {
      const value = Number(input.value);
      if (value > 0) engine.riskGate.setLimit(input.dataset.limit, value);
    });
  }

  byId('order-form').addEventListener('submit', (event) => {
    event.preventDefault();
    const request = {
      trader: byId('input-trader').value,
      side: document.querySelector('input[name="side"]:checked').value,
      price: toCents(byId('input-price').value),
      quantity: Number(byId('input-quantity').value),
    };
    const result = engine.submit(request);
    selectedOrderId = result.order.id;
    describeResult(result);
    render();
  });

  byId('replay-button').addEventListener('click', runReplay);
  byId('reset-button').addEventListener('click', startFresh);
}

function describeResult({ order, trades }) {
  if (order.rejectRule) {
    showMessage(`${order.id} rejected by rule "${order.rejectRule}".`, 'bad');
  } else if (trades.length === 0) {
    showMessage(`${order.id} is resting on the book.`, 'good');
  } else {
    const plural = trades.length === 1 ? '' : 's';
    showMessage(`${order.id} filled ${order.filled} of ${order.quantity} in ${trades.length} trade${plural}.`, 'good');
  }
}

function showMessage(text, kind) {
  const message = byId('order-message');
  message.textContent = text;
  message.className = 'message ' + kind;
}

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// Sends the scripted orders with real delays, so the rate limit sees real time.
async function runReplay() {
  const runId = ++replayRunId;
  const button = byId('replay-button');
  button.disabled = true;
  for (let step = 0; step < REPLAY_SCRIPT.length; step++) {
    const { delay, ...request } = REPLAY_SCRIPT[step];
    await wait(delay);
    if (runId !== replayRunId) return; // reset was pressed
    const result = engine.submit(request);
    button.textContent = `Replaying ${step + 1}/${REPLAY_SCRIPT.length}…`;
    describeResult(result);
    render();
  }
  button.textContent = '▶ Replay 30 orders';
  button.disabled = false;
}

// ---------- rendering ----------

function render() {
  renderStats();
  renderLadder();
  renderTape();
  renderOrders();
  renderDetail();
}

function renderStats() {
  const bid = engine.book.bestPrice('buy');
  const ask = engine.book.bestPrice('sell');
  byId('stat-last').textContent = engine.lastTradePrice ? formatPrice(engine.lastTradePrice) : '—';
  byId('stat-bid').textContent = bid ? formatPrice(bid) : '—';
  byId('stat-ask').textContent = ask ? formatPrice(ask) : '—';
  byId('stat-spread').textContent = bid && ask ? formatPrice(ask - bid) : '—';
  byId('stat-trades').textContent = engine.trades.length;
  byId('stat-rejected').textContent = engine.orders.filter((order) => order.rejectRule).length;
}

function renderLadder() {
  const asks = engine.book.depth('sell', LADDER_DEPTH).reverse(); // highest ask on top
  const bids = engine.book.depth('buy', LADDER_DEPTH);
  const biggest = Math.max(1, ...asks.concat(bids).map((level) => level.quantity));

  const ladder = byId('ladder');
  ladder.replaceChildren();
  const addRow = (level, side) => {
    const row = el('button', 'ladder-row ' + side);
    row.type = 'button';
    row.title = 'Use this price';
    const bar = el('span', 'depth-bar');
    bar.style.width = Math.round((level.quantity / biggest) * 100) + '%';
    row.append(bar, el('span', '', level.orderCount), el('span', 'price', formatPrice(level.price)),
      el('span', '', level.quantity));
    row.addEventListener('click', () => { byId('input-price').value = (level.price / 100).toFixed(2); });
    ladder.append(row);
  };

  asks.forEach((level) => addRow(level, 'sell'));
  const bid = engine.book.bestPrice('buy');
  const ask = engine.book.bestPrice('sell');
  ladder.append(el('div', 'spread-row', bid && ask ? `spread ${formatPrice(ask - bid)}` : 'one side is empty'));
  bids.forEach((level) => addRow(level, 'buy'));
}

function renderTape() {
  const tape = byId('tape');
  tape.replaceChildren();
  const latest = engine.trades.slice(-TAPE_LENGTH).reverse();
  if (latest.length === 0) tape.append(el('li', 'muted', 'No trades yet. Send a crossing order or press Replay.'));
  for (const trade of latest) {
    const item = el('li', trade.aggressorSide === 'buy' ? 'buy' : 'sell');
    item.append(
      el('span', 'price', formatPrice(trade.price)),
      el('span', '', `× ${trade.quantity}`),
      el('span', 'muted', `${trade.buyer} ← ${trade.seller}`),
      el('span', 'muted time', formatTime(trade.time)),
    );
    tape.append(item);
  }
}

function renderOrders() {
  const body = byId('orders-body');
  body.replaceChildren();
  for (const order of [...engine.orders].reverse()) {
    const row = el('tr', order.id === selectedOrderId ? 'selected' : '');
    row.tabIndex = 0;
    row.append(
      el('td', '', order.id), el('td', '', order.trader),
      el('td', order.side + '-text', order.side), el('td', '', formatPrice(order.price)),
      el('td', '', order.quantity), el('td', '', order.filled),
    );
    const stateCell = el('td');
    stateCell.append(el('span', stateClass(order.state), order.state));
    row.append(stateCell);
    const select = () => { selectedOrderId = order.id; render(); };
    row.addEventListener('click', select);
    row.addEventListener('keydown', (event) => { if (event.key === 'Enter') select(); });
    body.append(row);
  }
}

function renderDetail() {
  const detail = byId('order-detail');
  const order = selectedOrderId ? engine.findOrder(selectedOrderId) : null;
  detail.replaceChildren();
  if (!order) {
    detail.append(el('p', 'muted', 'Select an order to see every step it went through.'));
    return;
  }

  const title = el('p', 'detail-title');
  title.append(el('strong', '', `${order.id} · ${order.trader} ${order.side}s ${order.quantity} @ ${formatPrice(order.price)}`),
    el('span', stateClass(order.state), order.state));
  detail.append(title);

  const list = el('ol', 'history');
  for (const event of order.history) {
    const item = el('li');
    item.append(el('span', 'muted time', formatTime(event.time)), el('span', stateClass(event.state), event.state),
      el('span', '', event.note));
    list.append(item);
  }
  detail.append(list);

  if (isActive(order)) {
    const cancel = el('button', 'button', `Cancel ${order.remaining} unfilled`);
    cancel.addEventListener('click', () => { engine.cancel(order.id); render(); });
    detail.append(cancel);
  }
}

setUpControls();
startFresh();
