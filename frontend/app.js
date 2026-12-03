const $ = (id) => document.getElementById(id);

const state = {
  airports: [],
  pax: 1,
  query: null, // { from, to, date, pax }
  flights: [],
  sort: 'price',
  filters: { maxPrice: '', window: '' }, // '' = not set; kept across date changes, reset on a new route
  selected: null,
};
let fetchSeq = 0;
let filterTimer;

/* ---------- helpers ---------- */
async function api(path, options) {
  const res = await fetch(`/api${path}`, { headers: { 'Content-Type': 'application/json' }, ...options });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body.error || 'Request failed');
  return body;
}

function el(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children.filter((c) => c !== null && c !== undefined && c !== false));
  return node;
}

function toast(text, type = '') {
  const t = el('div', { className: `toast ${type}`, textContent: text });
  $('toasts').append(t);
  setTimeout(() => t.remove(), 4000);
}

// Dates are handled as UTC calendar days so they match the server's date validation.
const todayStr = () => new Date().toISOString().slice(0, 10);
const addDays = (str, n) => new Date(Date.parse(`${str}T00:00:00Z`) + n * 864e5).toISOString().slice(0, 10);
const fmtDate = (str, opts) => new Date(`${str}T00:00:00Z`).toLocaleDateString(undefined, { timeZone: 'UTC', ...opts });
const longDate = (str) => fmtDate(str, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });

const fmtDuration = (min) => `${Math.floor(min / 60)}h ${String(min % 60).padStart(2, '0')}m`;
const fmtPrice = (n) => `$${n.toFixed(2)}`;
const cityOf = (code) => state.airports.find((a) => a.code === code)?.city || code;

function toMinutes(hhmm) {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
}
function arrival(f) {
  const total = toMinutes(f.departs) + f.durationMin;
  const days = Math.floor(total / 1440);
  const t = total % 1440;
  const hhmm = `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
  return { time: hhmm, days };
}

/* ---------- navigation ---------- */
function showView(name) {
  $('view-search').hidden = name !== 'search';
  $('view-trips').hidden = name !== 'trips';
  document.querySelectorAll('.tab').forEach((t) => t.classList.toggle('active', t.dataset.view === name));
  if (name === 'trips') loadTrips();
  window.scrollTo({ top: 0 });
}
document.querySelectorAll('.tab').forEach((t) => t.addEventListener('click', () => showView(t.dataset.view)));
$('logo').addEventListener('click', (e) => {
  e.preventDefault();
  showView('search');
});

/* ---------- search form ---------- */
function setPax(n) {
  state.pax = Math.min(9, Math.max(1, n));
  $('pax-out').textContent = state.pax;
  $('pax-minus').disabled = state.pax <= 1;
  $('pax-plus').disabled = state.pax >= 9;
}
$('pax-minus').addEventListener('click', () => setPax(state.pax - 1));
$('pax-plus').addEventListener('click', () => setPax(state.pax + 1));

$('swap').addEventListener('click', () => {
  [$('from').value, $('to').value] = [$('to').value, $('from').value];
});

$('search-form').addEventListener('submit', (e) => {
  e.preventDefault();
  if ($('from').value === $('to').value) return toast('Origin and destination must be different', 'error');
  const routeChanged = !state.query || state.query.from !== $('from').value || state.query.to !== $('to').value;
  if (routeChanged) resetFilters();
  runSearch({ from: $('from').value, to: $('to').value, date: $('date').value, pax: state.pax });
});

// Builds the search URL from the current query and filters; returns null if a newer request superseded this one.
async function fetchFlights() {
  const q = state.query;
  const params = new URLSearchParams({ from: q.from, to: q.to, date: q.date });
  if (state.filters.maxPrice !== '') params.set('maxPrice', state.filters.maxPrice);
  if (state.filters.window) params.set('departWindow', state.filters.window);
  const seq = ++fetchSeq;
  try {
    const flights = await api(`/flights?${params}`);
    return seq === fetchSeq ? flights : null;
  } catch (err) {
    if (seq !== fetchSeq) return null;
    throw err;
  }
}

async function runSearch(query) {
  state.query = query;
  $('date').value = query.date;
  $('results-section').hidden = false;
  $('results-title').textContent = `${cityOf(query.from)} → ${cityOf(query.to)}`;
  $('results-sub').textContent = `${longDate(query.date)} · ${query.pax} passenger${query.pax > 1 ? 's' : ''}`;
  $('results-count').textContent = '';
  renderDateStrip();
  $('results').replaceChildren(...Array.from({ length: 3 }, () => el('div', { className: 'skeleton' })));
  $('search-btn').disabled = true;
  try {
    const flights = await fetchFlights();
    if (flights) {
      state.flights = flights;
      renderResults();
    }
  } catch (err) {
    $('results-count').textContent = '';
    $('results').replaceChildren(el('div', { className: 'empty', textContent: err.message }));
  } finally {
    $('search-btn').disabled = false;
  }
  $('results-section').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

/* ---------- filters ---------- */
const PRICE_RE = /^\d+(\.\d+)?$/;
const hasActiveFilters = () => state.filters.maxPrice !== '' || state.filters.window !== '';

function resetFilters() {
  clearTimeout(filterTimer);
  state.filters = { maxPrice: '', window: '' };
  $('max-price').value = '';
  $('depart-window').value = '';
  $('filter-error').textContent = '';
}

async function refreshResults() {
  if (!state.query) return;
  try {
    const flights = await fetchFlights();
    if (flights) {
      state.flights = flights;
      renderResults();
    }
  } catch (err) {
    $('results-count').textContent = '';
    $('results').replaceChildren(el('div', { className: 'empty', textContent: err.message }));
  }
}

function applyFilters() {
  const raw = $('max-price').value.trim();
  if ($('max-price').validity.badInput || (raw !== '' && !PRICE_RE.test(raw))) {
    $('filter-error').textContent = 'Enter a non-negative price';
    return;
  }
  $('filter-error').textContent = '';
  state.filters = { maxPrice: raw, window: $('depart-window').value };
  refreshResults();
}

function clearFilters() {
  resetFilters();
  refreshResults();
}

$('max-price').addEventListener('input', () => {
  clearTimeout(filterTimer);
  filterTimer = setTimeout(applyFilters, 300);
});
$('depart-window').addEventListener('change', () => {
  clearTimeout(filterTimer);
  applyFilters();
});
$('clear-filters').addEventListener('click', clearFilters);

function renderDateStrip() {
  const { date } = state.query;
  const pills = [];
  for (let i = -3; i <= 3; i++) {
    const d = addDays(date, i);
    if (d < todayStr()) continue;
    const pill = el(
      'button',
      { type: 'button', className: `date-pill${i === 0 ? ' active' : ''}` },
      fmtDate(d, { weekday: 'short' }),
      el('small', { textContent: fmtDate(d, { month: 'short', day: 'numeric' }) }),
    );
    pill.addEventListener('click', () => i !== 0 && runSearch({ ...state.query, date: d }));
    pills.push(pill);
  }
  $('date-strip').replaceChildren(...pills);
}

$('sort-chips').addEventListener('click', (e) => {
  const chip = e.target.closest('.chip');
  if (!chip) return;
  state.sort = chip.dataset.sort;
  document.querySelectorAll('.chip').forEach((c) => c.classList.toggle('active', c === chip));
  renderResults();
});

const sorters = {
  price: (a, b) => a.price - b.price,
  duration: (a, b) => a.durationMin - b.durationMin,
  departs: (a, b) => toMinutes(a.departs) - toMinutes(b.departs),
};

function renderResults() {
  const count = state.flights.length;
  $('results-count').textContent = `${count} flight${count === 1 ? '' : 's'} found`;
  if (!count) {
    if (hasActiveFilters()) {
      const clear = el('button', { type: 'button', className: 'ghost', textContent: 'Clear filters' });
      clear.addEventListener('click', clearFilters);
      $('results').replaceChildren(el('div', { className: 'empty' }, el('p', { textContent: 'No flights match your filters' }), clear));
      return;
    }
    $('results').replaceChildren(
      el('div', { className: 'empty', textContent: 'No flights on this route. Try different airports or another date.' }),
    );
    return;
  }
  const cheapest = Math.min(...state.flights.map((f) => f.price));
  const fastest = Math.min(...state.flights.map((f) => f.durationMin));
  const { pax } = state.query;

  $('results').replaceChildren(
    ...[...state.flights].sort(sorters[state.sort]).map((f) => {
      const arr = arrival(f);
      const soldOut = f.available < pax;
      const btn = el('button', {
        type: 'button',
        className: 'primary sm',
        textContent: f.available === 0 ? 'Sold out' : soldOut ? 'Not enough seats' : 'Select',
        disabled: soldOut,
      });
      btn.addEventListener('click', () => openBooking(f));

      return el(
        'article',
        { className: 'flight' },
        el(
          'div',
          { className: 'flight-main' },
          el('div', {}, el('div', { className: 'time', textContent: f.departs }), el('div', { className: 'code', textContent: f.from })),
          el(
            'div',
            { className: 'route-line' },
            fmtDuration(f.durationMin),
            el('div', { className: 'bar' }),
            'Nonstop',
          ),
          el(
            'div',
            {},
            el('div', { className: 'time' }, arr.time, arr.days ? el('sup', { textContent: `+${arr.days}` }) : null),
            el('div', { className: 'code', textContent: f.to }),
          ),
        ),
        el(
          'div',
          { className: 'flight-side' },
          el('div', { className: 'price' }, fmtPrice(f.price), el('small', { textContent: ' / person' })),
          btn,
        ),
        el(
          'div',
          { className: 'meta' },
          el('span', { className: 'tag', textContent: f.id }),
          f.price === cheapest ? el('span', { className: 'tag good', textContent: 'Cheapest' }) : null,
          f.durationMin === fastest ? el('span', { className: 'tag good', textContent: 'Fastest' }) : null,
          f.available <= 10 ? el('span', { className: 'tag warn', textContent: `Only ${f.available} seats left` }) : el('span', { className: 'tag', textContent: `${f.available} seats left` }),
        ),
      );
    }),
  );
}

/* ---------- booking dialog ---------- */
function openBooking(flight) {
  const { pax } = state.query;
  state.selected = flight;
  const arr = arrival(flight);

  $('book-summary').replaceChildren(
    el('strong', { textContent: `${cityOf(flight.from)} (${flight.from}) → ${cityOf(flight.to)} (${flight.to})` }),
    el('br'),
    `${longDate(flight.date)} · ${flight.departs} – ${arr.time}${arr.days ? ` (+${arr.days})` : ''} · ${fmtDuration(flight.durationMin)} · ${flight.id}`,
  );

  $('passenger-fields').replaceChildren(
    ...Array.from({ length: pax }, (_, i) => {
      const id = `pname-${i}`;
      return el(
        'div',
        { className: 'field' },
        el('label', { htmlFor: id, textContent: `Passenger ${i + 1} – full name` }),
        el('input', { id, type: 'text', className: 'pname', placeholder: 'As on passport', autocomplete: 'name' }),
      );
    }),
  );

  $('price-box').replaceChildren(
    el('div', {}, el('span', { textContent: `Fare × ${pax}` }), el('span', { textContent: `${fmtPrice(flight.price)} × ${pax}` })),
    el('div', { className: 'total' }, el('span', { textContent: 'Total' }), el('span', { textContent: fmtPrice(flight.price * pax) })),
  );
  $('book-error').textContent = '';
  $('book-dialog').showModal();
  document.querySelector('.pname').focus();
}

const closeBooking = () => $('book-dialog').close();
$('book-close').addEventListener('click', closeBooking);
$('book-cancel').addEventListener('click', closeBooking);

$('booking-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const names = [...document.querySelectorAll('.pname')];
  const email = $('email');
  let valid = true;
  names.forEach((i) => {
    const bad = !i.value.trim();
    i.classList.toggle('invalid', bad);
    valid &&= !bad;
  });
  const emailBad = !/^\S+@\S+\.\S+$/.test(email.value);
  email.classList.toggle('invalid', emailBad);
  if (!valid || emailBad) {
    $('book-error').textContent = !valid ? 'Please enter every passenger name.' : 'Please enter a valid email.';
    return;
  }

  const f = state.selected;
  $('book-submit').disabled = true;
  $('book-error').textContent = '';
  try {
    const booking = await api('/bookings', {
      method: 'POST',
      body: JSON.stringify({
        flightId: f.id,
        date: f.date,
        passengers: names.map((i) => ({ name: i.value })),
        contact: { email: email.value },
      }),
    });
    closeBooking();
    showConfirmation(booking);
    loadTrips();
    if (state.query) runSearchSilently();
  } catch (err) {
    $('book-error').textContent = err.message;
  } finally {
    $('book-submit').disabled = false;
  }
});

// Refresh seat counts after booking without re-scrolling or showing skeletons.
async function runSearchSilently() {
  try {
    const flights = await fetchFlights();
    if (flights) {
      state.flights = flights;
      renderResults();
    }
  } catch {
    /* non-critical */
  }
}

/* ---------- boarding pass ---------- */
function passEl(b, { withHeaderStatus = false } = {}) {
  const dl = (label, value) => el('div', {}, el('dt', { textContent: label }), el('dd', { textContent: value }));
  return el(
    'div',
    { className: 'pass' },
    el(
      'div',
      { className: 'pass-top' },
      el('span', { textContent: `Booking ${b.reference}` }),
      withHeaderStatus ? el('span', { className: 'status', textContent: b.status }) : el('span', { textContent: b.flightId }),
    ),
    el(
      'div',
      { className: 'pass-body' },
      el('div', {}, el('div', { className: 'big', textContent: b.from }), el('div', { className: 'muted', textContent: cityOf(b.from) })),
      el('div', { className: 'plane', textContent: '✈' }),
      el('div', {}, el('div', { className: 'big', textContent: b.to }), el('div', { className: 'muted', textContent: cityOf(b.to) })),
    ),
    el(
      'dl',
      { className: 'pass-foot' },
      dl('Date', fmtDate(b.date, { month: 'short', day: 'numeric', year: 'numeric' })),
      dl('Departs', b.departs),
      dl('Flight', b.flightId),
      dl('Passengers', b.passengers.map((p) => p.name).join(', ')),
      dl('Total', fmtPrice(b.totalPrice)),
    ),
  );
}

function showConfirmation(b) {
  const close = el('button', { type: 'button', className: 'primary', textContent: 'Done' });
  close.addEventListener('click', () => $('confirm-dialog').close());
  const trips = el('button', { type: 'button', className: 'ghost', textContent: 'View my trips' });
  trips.addEventListener('click', () => {
    $('confirm-dialog').close();
    showView('trips');
  });
  $('confirm-body').replaceChildren(
    el(
      'div',
      { className: 'success-head' },
      el('div', { className: 'tick', textContent: '✓' }),
      el('h3', { textContent: 'Booking confirmed!' }),
      el('p', { className: 'muted', textContent: `Keep your reference ${b.reference} · Contact: ${b.contactEmail}` }),
    ),
    passEl(b),
    el('div', { className: 'dlg-actions' }, trips, close),
  );
  $('confirm-dialog').showModal();
}

/* ---------- trips ---------- */
async function loadTrips() {
  let bookings;
  try {
    bookings = await api('/bookings');
  } catch (err) {
    return toast(err.message, 'error');
  }
  const active = bookings.filter((b) => b.status === 'CONFIRMED').length;
  $('trip-count').textContent = active;
  $('trip-count').hidden = active === 0;

  if (!bookings.length) {
    $('trips').replaceChildren(el('div', { className: 'empty', textContent: 'No trips yet. Search for a flight to get started.' }));
    return;
  }
  $('trips').replaceChildren(
    ...bookings.map((b) => {
      const cancelled = b.status === 'CANCELLED';
      const wrap = el('div', { className: `trip${cancelled ? ' cancelled' : ''}` }, passEl(b, { withHeaderStatus: true }));
      if (!cancelled) {
        const btn = el('button', { type: 'button', className: 'danger', textContent: 'Cancel booking' });
        btn.addEventListener('click', () => confirmCancel(b));
        wrap.firstChild.append(
          el('div', { className: 'trip-actions' }, el('span', { className: 'muted', textContent: `Contact: ${b.contactEmail}` }), btn),
        );
      }
      return wrap;
    }),
  );
}

function confirmCancel(b) {
  const dlg = $('cancel-dialog');
  $('cancel-text').textContent = `${b.reference}: ${cityOf(b.from)} → ${cityOf(b.to)} on ${longDate(b.date)}.`;
  dlg.addEventListener(
    'close',
    async () => {
      if (dlg.returnValue !== 'yes') return;
      try {
        await api(`/bookings/${b.reference}`, { method: 'DELETE' });
        toast(`Booking ${b.reference} cancelled`, 'success');
        loadTrips();
        if (state.query) runSearchSilently();
      } catch (err) {
        toast(err.message, 'error');
      }
    },
    { once: true },
  );
  dlg.returnValue = '';
  dlg.showModal();
}

/* ---------- init ---------- */
async function init() {
  setPax(1);
  const today = todayStr();
  $('date').min = today;
  $('date').value = addDays(today, 7);
  try {
    state.airports = await api('/airports');
  } catch (err) {
    return toast(err.message, 'error');
  }
  for (const id of ['from', 'to']) {
    $(id).replaceChildren(...state.airports.map((a) => el('option', { value: a.code, textContent: `${a.city} (${a.code})` })));
  }
  $('to').selectedIndex = 1;
  loadTrips();
}
init();
