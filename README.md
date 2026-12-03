# Flight Booking

A simple flight booking app with a dependency-free Node.js backend (REST API) and a vanilla JS frontend, served by the same server. Data is stored in memory and resets on restart.

## Run

```
npm start
```

Open http://localhost:3000 (set `PORT` to change it). Requires Node.js 18+.

## Test

```
npm test
```

## API

| Method | Path | Description |
|---|---|---|
| GET | `/api/airports` | List airports |
| GET | `/api/flights?from=JFK&to=LAX&date=YYYY-MM-DD` | Search flights with seat availability. Optional filters: `maxPrice` (number ≥ 0, price per person) and `departWindow` (`morning` 05:00–11:59, `afternoon` 12:00–17:59, `evening` 18:00–23:59); combined with AND. Invalid values return `400` |
| POST | `/api/bookings` | Body: `{ flightId, date, passengers: [{name}], contact: {email} }` |
| GET | `/api/bookings` | List bookings |
| GET | `/api/bookings/:ref` | Get a booking |
| DELETE | `/api/bookings/:ref` | Cancel a booking (frees seats) |
