const test = require('node:test');
const assert = require('node:assert');
const { createServer } = require('./server');
const { DEPART_WINDOWS, inWindow } = require('./store');

const future = new Date(Date.now() + 7 * 864e5).toISOString().slice(0, 10);

async function withServer(fn) {
  const server = createServer();
  await new Promise((r) => server.listen(0, r));
  const base = `http://localhost:${server.address().port}`;
  try {
    await fn(base);
  } finally {
    server.close();
  }
}

const post = (base, body) =>
  fetch(`${base}/api/bookings`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

test('search, book, seat count, and cancel', async () => {
  await withServer(async (base) => {
    const url = `${base}/api/flights?from=JFK&to=LAX&date=${future}`;
    const f = (await (await fetch(url)).json())[0];

    const res = await post(base, {
      flightId: f.id,
      date: future,
      passengers: [{ name: 'Ada' }, { name: 'Bob' }],
      contact: { email: 'ada@example.com' },
    });
    assert.strictEqual(res.status, 201);
    const booking = await res.json();
    assert.strictEqual(booking.totalPrice, f.price * 2);

    let after = (await (await fetch(url)).json())[0];
    assert.strictEqual(after.available, f.available - 2);

    const del = await fetch(`${base}/api/bookings/${booking.reference}`, { method: 'DELETE' });
    assert.strictEqual((await del.json()).status, 'CANCELLED');
    after = (await (await fetch(url)).json())[0];
    assert.strictEqual(after.available, f.available);
  });
});

test('validation and overbooking are rejected', async () => {
  await withServer(async (base) => {
    assert.strictEqual((await fetch(`${base}/api/flights?date=2000-01-01`)).status, 400);
    assert.strictEqual((await post(base, { flightId: 'FB101', date: future, passengers: [], contact: {} })).status, 400);
    const many = Array.from({ length: 9 }, (_, i) => ({ name: `P${i}` }));
    const ok = { flightId: 'FB301', date: future, passengers: many, contact: { email: 'a@b.co' } };
    for (let i = 0; i < 3; i++) assert.strictEqual((await post(base, ok)).status, 201);
    assert.strictEqual((await post(base, ok)).status, 409); // 30 seats, 27 taken
  });
});

const search = async (base, qs) => {
  const res = await fetch(`${base}/api/flights?date=${future}&${qs}`);
  return { status: res.status, body: await res.json() };
};
const ids = (r) => r.body.map((f) => f.id).sort();

test('GET /api/flights without filter params is unchanged and blank filters are ignored', async () => {
  await withServer(async (base) => {
    const plain = await search(base, 'from=JFK&to=LAX');
    assert.strictEqual(plain.status, 200);
    assert.deepStrictEqual(ids(plain), ['FB101', 'FB503']);
    assert.deepStrictEqual(Object.keys(plain.body[0]).sort(), [
      'available', 'date', 'departs', 'durationMin', 'from', 'id', 'price', 'seats', 'to',
    ]);
    assert.deepStrictEqual((await search(base, 'from=JFK&to=LAX&maxPrice=&departWindow=')).body, plain.body);
  });
});

test('GET /api/flights filters by maxPrice (inclusive) and accepts 0 and decimals', async () => {
  await withServer(async (base) => {
    assert.deepStrictEqual(ids(await search(base, 'from=JFK&to=LAX&maxPrice=260')), ['FB503']);
    assert.deepStrictEqual(ids(await search(base, 'from=JFK&to=LAX&maxPrice=249')), ['FB503']);
    assert.deepStrictEqual(ids(await search(base, 'from=JFK&to=LAX&maxPrice=248.99')), []);
    const zero = await search(base, 'from=JFK&to=LAX&maxPrice=0');
    assert.strictEqual(zero.status, 200);
    assert.deepStrictEqual(zero.body, []);
    assert.deepStrictEqual(ids(await search(base, 'maxPrice=100')), ['FB301', 'FB501']);
  });
});

test('GET /api/flights filters by departWindow', async () => {
  await withServer(async (base) => {
    assert.deepStrictEqual(ids(await search(base, 'departWindow=morning')), ['FB101', 'FB201', 'FB301', 'FB401', 'FB501']);
    assert.deepStrictEqual(ids(await search(base, 'departWindow=afternoon')), ['FB102', 'FB202', 'FB302', 'FB502']);
    assert.deepStrictEqual(ids(await search(base, 'departWindow=evening')), ['FB402', 'FB503']);
    assert.deepStrictEqual(ids(await search(base, 'from=JFK&to=LAX&departWindow=morning')), ['FB101']);
  });
});

test('GET /api/flights combines maxPrice and departWindow with AND', async () => {
  await withServer(async (base) => {
    assert.deepStrictEqual(ids(await search(base, 'from=JFK&to=LAX&maxPrice=260&departWindow=morning')), []);
    assert.deepStrictEqual(ids(await search(base, 'from=JFK&to=LAX&maxPrice=300&departWindow=evening')), ['FB503']);
  });
});

test('GET /api/flights rejects invalid maxPrice and departWindow with 400', async () => {
  await withServer(async (base) => {
    for (const qs of ['maxPrice=abc', 'maxPrice=-5', 'maxPrice=Infinity', 'maxPrice=1e3']) {
      const r = await search(base, qs);
      assert.strictEqual(r.status, 400, qs);
      assert.strictEqual(r.body.error, 'maxPrice must be a non-negative number');
    }
    for (const qs of ['departWindow=night', 'departWindow=Morning', 'departWindow=constructor']) {
      const r = await search(base, qs);
      assert.strictEqual(r.status, 400, qs);
      assert.strictEqual(r.body.error, 'departWindow must be morning, afternoon or evening');
    }
  });
});

test('GET /api/flights reports date errors before filter errors', async () => {
  await withServer(async (base) => {
    const res = await fetch(`${base}/api/flights?date=2000-01-01&maxPrice=abc`);
    assert.strictEqual(res.status, 400);
    assert.strictEqual((await res.json()).error, 'Date cannot be in the past');
  });
});

test('departure windows include their first minute and exclude the next window', () => {
  const windowOf = (hhmm) => Object.keys(DEPART_WINDOWS).find((name) => inWindow(hhmm, DEPART_WINDOWS[name])) || null;
  const expected = {
    '00:00': null, '04:59': null, '05:00': 'morning', '11:59': 'morning',
    '12:00': 'afternoon', '17:59': 'afternoon', '18:00': 'evening', '23:59': 'evening',
  };
  for (const [time, name] of Object.entries(expected)) assert.strictEqual(windowOf(time), name, time);
});

test('GET /api/flights trims whitespace around filter values', async () => {
  await withServer(async (base) => {
    assert.deepStrictEqual(ids(await search(base, 'from=JFK&to=LAX&maxPrice=%20260%20&departWindow=%20evening')), ['FB503']);
  });
});
