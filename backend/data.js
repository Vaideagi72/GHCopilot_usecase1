// Daily flight schedule (in-memory). Availability is tracked per flight per date.
const airports = [
  { code: 'JFK', city: 'New York' },
  { code: 'LAX', city: 'Los Angeles' },
  { code: 'ORD', city: 'Chicago' },
  { code: 'SFO', city: 'San Francisco' },
  { code: 'MIA', city: 'Miami' },
  { code: 'SEA', city: 'Seattle' },
];

const flights = [
  { id: 'FB101', from: 'JFK', to: 'LAX', departs: '08:00', durationMin: 385, price: 289, seats: 60 },
  { id: 'FB102', from: 'LAX', to: 'JFK', departs: '13:30', durationMin: 305, price: 279, seats: 60 },
  { id: 'FB201', from: 'JFK', to: 'ORD', departs: '07:15', durationMin: 155, price: 129, seats: 40 },
  { id: 'FB202', from: 'ORD', to: 'JFK', departs: '17:45', durationMin: 135, price: 119, seats: 40 },
  { id: 'FB301', from: 'SFO', to: 'SEA', departs: '09:20', durationMin: 120, price: 99, seats: 30 },
  { id: 'FB302', from: 'SEA', to: 'SFO', departs: '15:10', durationMin: 125, price: 105, seats: 30 },
  { id: 'FB401', from: 'MIA', to: 'JFK', departs: '11:00', durationMin: 180, price: 159, seats: 50 },
  { id: 'FB402', from: 'JFK', to: 'MIA', departs: '19:40', durationMin: 190, price: 165, seats: 50 },
  { id: 'FB501', from: 'LAX', to: 'SFO', departs: '06:45', durationMin: 85, price: 79, seats: 30 },
  { id: 'FB502', from: 'ORD', to: 'LAX', departs: '12:05', durationMin: 270, price: 219, seats: 45 },
  { id: 'FB503', from: 'JFK', to: 'LAX', departs: '18:30', durationMin: 390, price: 249, seats: 60 },
];

module.exports = { airports, flights };
