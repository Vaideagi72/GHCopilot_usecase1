# Changelog

All notable changes to this project are documented here. The format follows [Keep a Changelog](https://keepachangelog.com/).

## [Unreleased]

### Added
- Flight search filters: optional `maxPrice` (per person, USD) and `departWindow` (`morning` 05:00–11:59, `afternoon` 12:00–17:59, `evening` 18:00–23:59) query parameters on `GET /api/flights`, combined with AND; invalid values return `400 { "error": "..." }`.
- Results page filter panel (Max price, Departure time, Clear filters), an "N flights found" count and a "No flights match your filters" empty state.
- API tests for each filter, combined filters, boundary values, blank/whitespace values and invalid input.

### Changed
- Filters persist when switching dates with the date strip and reset when the origin or destination changes; the active sort order is preserved.
- The post-booking/cancel results refresh keeps the active filters.
- `README.md` and `.github/copilot-instructions.md` document the new parameters and element ids.

*Closes: FB-1*
