const crypto = require('crypto');
const { airports, flights } = require('./data');

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const MAX_PRICE_RE = /^\d+(\.\d+)?$/;
// Minutes since midnight: inclusive start, exclusive end.
const DEPART_WINDOWS = {
  morning: [5 * 60, 12 * 60],
  afternoon: [12 * 60, 18 * 60],
  evening: [18 * 60, 24 * 60],
};
const todayStr = () => new Date().toISOString().slice(0, 10);

const isBlank = (v) => v === undefined || v === null || String(v).trim() === '';
const inWindow = (hhmm, [start, end]) => {
  const [h, m] = hhmm.split(':').map(Number);
  const minutes = h * 60 + m;
  return minutes >= start && minutes < end;
};

function parseFilters({ maxPrice, departWindow }) {
  const filters = {};
  if (!isBlank(maxPrice)) {
    const raw = String(maxPrice).trim();
    if (!MAX_PRICE_RE.test(raw)) throw new HttpError(400, 'maxPrice must be a non-negative number');
    filters.maxPrice = Number(raw);
  }
  if (!isBlank(departWindow)) {
    const raw = String(departWindow).trim();
    if (!Object.hasOwn(DEPART_WINDOWS, raw)) {
      throw new HttpError(400, 'departWindow must be morning, afternoon or evening');
    }
    filters.window = DEPART_WINDOWS[raw];
  }
  return filters;
}

function createStore() {
  const bookings = new Map(); // reference -> booking
  const booked = new Map(); // `${flightId}|${date}` -> seats taken

  const seatsTaken = (id, date) => booked.get(`${id}|${date}`) || 0;
  const withAvailability = (f, date) => ({ ...f, date, available: f.seats - seatsTaken(f.id, date) });
  const validDate = (d) => DATE_RE.test(d || '') && !Number.isNaN(Date.parse(d));

  function searchFlights({ from, to, date, maxPrice, departWindow }) {
    if (!validDate(date)) throw new HttpError(400, 'A valid date (YYYY-MM-DD) is required');
    if (date < todayStr()) throw new HttpError(400, 'Date cannot be in the past');
    const { maxPrice: cap, window } = parseFilters({ maxPrice, departWindow });
    return flights
      .filter((f) => (!from || f.from === from) && (!to || f.to === to))
      .filter((f) => cap === undefined || f.price <= cap)
      .filter((f) => !window || inWindow(f.departs, window))
      .map((f) => withAvailability(f, date));
  }

  function createBooking({ flightId, date, passengers, contact }) {
    const flight = flights.find((f) => f.id === flightId);
    if (!flight) throw new HttpError(404, 'Flight not found');
    if (!validDate(date) || date < todayStr()) throw new HttpError(400, 'A valid future date is required');
    if (!Array.isArray(passengers) || passengers.length < 1 || passengers.length > 9) {
      throw new HttpError(400, 'Between 1 and 9 passengers are required');
    }
    for (const p of passengers) {
      if (!p || typeof p.name !== 'string' || !p.name.trim()) {
        throw new HttpError(400, 'Every passenger needs a name');
      }
    }
    if (!contact || !/^\S+@\S+\.\S+$/.test(contact.email || '')) {
      throw new HttpError(400, 'A valid contact email is required');
    }
    if (flight.seats - seatsTaken(flightId, date) < passengers.length) {
      throw new HttpError(409, 'Not enough seats available');
    }

    booked.set(`${flightId}|${date}`, seatsTaken(flightId, date) + passengers.length);
    const booking = {
      reference: crypto.randomBytes(3).toString('hex').toUpperCase(),
      flightId,
      from: flight.from,
      to: flight.to,
      departs: flight.departs,
      date,
      passengers: passengers.map((p) => ({ name: p.name.trim() })),
      contactEmail: contact.email,
      totalPrice: flight.price * passengers.length,
      status: 'CONFIRMED',
      createdAt: new Date().toISOString(),
    };
    bookings.set(booking.reference, booking);
    return booking;
  }

  function getBooking(ref) {
    const b = bookings.get(String(ref).toUpperCase());
    if (!b) throw new HttpError(404, 'Booking not found');
    return b;
  }

  function cancelBooking(ref) {
    const b = getBooking(ref);
    if (b.status === 'CANCELLED') return b;
    b.status = 'CANCELLED';
    booked.set(`${b.flightId}|${b.date}`, seatsTaken(b.flightId, b.date) - b.passengers.length);
    return b;
  }

  return {
    airports: () => airports,
    searchFlights,
    createBooking,
    getBooking,
    cancelBooking,
    listBookings: () => [...bookings.values()].sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
  };
}

module.exports = { createStore, HttpError, DEPART_WINDOWS, inWindow };
