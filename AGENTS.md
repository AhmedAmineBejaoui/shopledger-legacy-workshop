# ShopLedger repository guide

## Stack

- Node.js and Express 4 provide the HTTP server and API.
- The browser UI is static HTML, CSS, and vanilla JavaScript in `public/`.
- Application state is stored in `data/db.json` through `lib/store.js`.
- Runtime dependencies are `express` and `body-parser`; do not add dependencies.

## Module map

- `server.js` serves `public/`, mounts the API routers, and serves printable invoice pages.
- `routes/products.js` provides product and coupon lookup.
- `routes/orders.js` lists, places, and cancels orders.
- `routes/customers.js` lists customer accounts and records settlements.
- `routes/reports.js` serves dashboard/reconciliation data, pricing previews, and admin export.
- `lib/store.js` reads and writes the JSON data file and appends audit entries.
- `lib/orders.js`, `lib/inventory.js`, `lib/pricing.js`, `lib/coupons.js`, `lib/tax.js`, and `lib/ledger.js` implement order, stock, pricing, promotion, tax, and customer-credit logic.
- `lib/reports.js`, `lib/invoice.js`, and `lib/dates.js` implement reporting, printable invoices, and date helpers.
- `config.js` contains port, shop, tax, inventory, and coupon configuration.
- `data/db.json` contains the current application data.

## Commands

- `npm start` starts the server with `node server.js`.
- `npm test` is currently a placeholder that exits with an error; no test suite is configured.

## Change rules

- Before changing behaviour, write characterization tests for the existing behaviour.
- Change only the module the ticket is about.
- Tests must never read or write `data/db.json`.
- Add no dependencies.
