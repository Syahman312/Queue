// Self-check for core.js rules: node core.test.js
const assert = require('assert');
const CORE = require('./core.js');
const items = [
  { id: 'f1', type: 'food', name: 'Nasi', price: '9', active: 'true' },
  { id: 'f2', type: 'food', name: 'Off', price: '5', active: 'false' },
  { id: 's1', type: 'service', name: 'Cut', price: '20', mins: '60', active: 'true' },
  { id: 'r1', type: 'room', name: 'Room', price: '100', active: 'true' }
];
const orders = [], settings = { open: '09:00', close: '18:00', slot: 30, cap: 1, ahead: 30 };
const st = {
  settings: () => settings, items: () => items, orders: () => orders, addOrder: o => orders.push(o),
  setStatus: (id, s) => { const o = orders.find(x => x.id === id); if (o) o.status = s; return !!o; },
  auth: p => p === '9999' || 'Wrong PIN', today: () => '2026-12-17', nowHM: () => '10:00'
};
const who = { name: 'Ali', phone: '012-3456789' };
const order = o => CORE.handle(st, { action: 'order', order: Object.assign({}, who, o) });

// food: server prices it, ignores unavailable items, rejects empty cart and past pickup
let r = order({ type: 'food', lines: [['f1', 2], ['f2', 3]] });
assert.ok(r.ok && r.order.total === 18 && r.order.summary.startsWith('2× Nasi'));
assert.ok(!order({ type: 'food', lines: [['f2', 1]] }).ok);
assert.ok(!order({ type: 'food', lines: [['f1', 1]], time: '09:30' }).ok);
assert.ok(!order({ type: 'food', lines: [['f1', 1]], name: '' }).ok);

// service: 60-min booking at 11:00 blocks 10:30 and 11:30 but not 12:00; past slots refused
assert.ok(order({ type: 'service', itemId: 's1', date: '2026-12-17', time: '11:00' }).ok);
assert.ok(!order({ type: 'service', itemId: 's1', date: '2026-12-17', time: '10:30' }).ok);
assert.ok(!order({ type: 'service', itemId: 's1', date: '2026-12-17', time: '11:30' }).ok);
assert.ok(order({ type: 'service', itemId: 's1', date: '2026-12-17', time: '12:00' }).ok);
assert.ok(!order({ type: 'service', itemId: 's1', date: '2026-12-17', time: '09:30' }).ok);
assert.ok(!order({ type: 'service', itemId: 's1', date: '2026-12-17', time: '17:30' }).ok); // runs past closing

// room: overlapping stays refused, back-to-back allowed, nights priced
r = order({ type: 'room', itemId: 'r1', checkIn: '2026-12-20', checkOut: '2026-12-22' });
assert.ok(r.ok && r.order.total === 200);
assert.ok(!order({ type: 'room', itemId: 'r1', checkIn: '2026-12-21', checkOut: '2026-12-23' }).ok);
assert.ok(order({ type: 'room', itemId: 'r1', checkIn: '2026-12-22', checkOut: '2026-12-23' }).ok);
assert.ok(!order({ type: 'room', itemId: 'r1', checkIn: '2026-12-10', checkOut: '2026-12-11' }).ok);

// cancelling frees the dates; public data never leaks names
const id = r.order.id;
assert.ok(!CORE.handle(st, { action: 'admin', pin: '1', op: 'status', id, status: 'cancelled' }).ok);
assert.ok(CORE.handle(st, { action: 'admin', pin: '9999', op: 'status', id, status: 'cancelled' }).ok);
assert.ok(order({ type: 'room', itemId: 'r1', checkIn: '2026-12-21', checkOut: '2026-12-22' }).ok);
assert.ok(!JSON.stringify(CORE.handle(st, { action: 'public' })).includes('Ali'));
// food: no orders after closing, pickup must be inside opening hours
const late = Object.assign({}, st, { nowHM: () => '18:00' });
assert.ok(!CORE.handle(late, { action: 'order', order: Object.assign({ type: 'food', lines: [['f1', 1]] }, who) }).ok);
assert.ok(!order({ type: 'food', lines: [['f1', 1]], time: '19:00' }).ok);
assert.ok(order({ type: 'food', lines: [['f1', 1]], time: '17:30' }).ok);

// cap: 2 customers at once fit in one slot, the third is refused
settings.cap = 2;
assert.ok(order({ type: 'service', itemId: 's1', date: '2026-12-18', time: '11:00' }).ok);
assert.ok(order({ type: 'service', itemId: 's1', date: '2026-12-18', time: '11:00' }).ok);
assert.ok(!order({ type: 'service', itemId: 's1', date: '2026-12-18', time: '11:00' }).ok);
settings.cap = 1;

// price typed with a comma in the Sheet still counts
assert.strictEqual(CORE.num('1,200'), 1200);
assert.strictEqual(CORE.num('abc'), 0);

// owner list: open orders stay visible even when 500+ newer orders exist
const big = Object.assign({}, st, { orders: () => [{ id: 'OLD', at: 1, status: 'confirmed' }].concat(Array.from({ length: 600 }, (_, i) => ({ id: 'D' + i, at: 10 + i, status: 'done' }))) });
const ls = CORE.handle(big, { action: 'admin', pin: '9999', op: 'list' }).orders;
assert.ok(ls.length === 501 && ls.some(o => o.id === 'OLD'));
console.log('core ok');
// theme: owner can set a known theme; anything else falls back to the default
const set = t => (CORE.handle(st, { action: 'admin', pin: '9999', op: 'settings', settings: { name: 'X', open: '09:00', close: '18:00', theme: t } }) || {}).settings;
st.saveSettings = x => Object.assign(settings, x);
assert.strictEqual(set('kopi').theme, 'kopi');
assert.strictEqual(set('<script>').theme, 'mint');
assert.strictEqual(CORE.handle(st, { action: 'public' }).settings.theme, 'mint');
assert.ok(!CORE.handle(st, { action: 'admin', pin: 'x', op: 'settings', settings: { theme: 'day' } }).ok);
console.log('theme ok');
// export to the Business app: key required, only finished orders, lines add up to the total
st.exportKey = () => 'k'.repeat(32);
assert.ok(!CORE.handle(st, { action: 'export', key: 'wrong' }).ok && !CORE.handle(Object.assign({}, st, { exportKey: () => '' }), { action: 'export', key: '' }).ok);
const f = order({ type: 'food', lines: [['f1', 2]] }).order;
CORE.handle(st, { action: 'admin', pin: '9999', op: 'status', id: f.id, status: 'done' });
items[0].price = '11';   // price changed after the order: falls back to one line with the order's total
let ex = CORE.handle(st, { action: 'export', key: 'k'.repeat(32) });
assert.ok(ex.ok && ex.orders.length === 1 && ex.orders[0].id === f.id && ex.orders[0].total === 18);
assert.deepStrictEqual(ex.orders[0].lines, [{ desc: f.summary, qty: 1, unitPrice: 18 }]);
items[0].price = '9';
assert.deepStrictEqual(CORE.handle(st, { action: 'export', key: 'k'.repeat(32) }).orders[0].lines, [{ desc: 'Nasi', qty: 2, unitPrice: 9 }]);
const rm = order({ type: 'room', itemId: 'r1', checkIn: '2026-12-24', checkOut: '2026-12-27' }).order;
CORE.handle(st, { action: 'admin', pin: '9999', op: 'status', id: rm.id, status: 'done' });
const er = CORE.handle(st, { action: 'export', key: 'k'.repeat(32) }).orders.find(o => o.id === rm.id);
assert.ok(er.date === '2026-12-24' && er.lines[0].qty === 3 && er.lines[0].unitPrice === 100 && !('pin' in er));
console.log('export ok');

// track: customer sees status of own orders only (id + phone digits must match)
const tr = b => CORE.handle(st, Object.assign({ action: 'track' }, b));
let t1 = tr({ orders: [{ id: f.id, phone: '0123456789' }, { id: f.id, phone: '0111111111' }, { id: 'NOPE', phone: '0123456789' }, { id: rm.id, phone: '' }] });
assert.ok(t1.ok && t1.orders.length === 1 && t1.orders[0].status === 'done' && !('phone' in t1.orders[0]) && !('name' in t1.orders[0]));
assert.ok(tr({}).ok && tr({ orders: 'x' }).orders.length === 0);
console.log('track ok');
