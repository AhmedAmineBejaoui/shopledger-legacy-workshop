# Administrative export

The export route returns the entire application database. It is disabled unless
the process is started with a non-blank, whitespace-free
`SHOPLEDGER_ADMIN_KEY` supplied through its environment or secret manager.
Use a long, randomly generated value, not a value checked into source control.
Do not put credentials in URLs. A query-string `key` is rejected.

A trusted client can call `GET /api/admin/export` with an `Authorization` header whose value is `Bearer ` followed by the configured secret. Use a client that reads the credential securely from its environment or secret store. Do not place the value in a URL, shell command line, or logs. Use TLS for any non-local connection. The response is marked non-cacheable;
missing or incorrect credentials cannot export data.

Other legacy application routes are not authenticated. This change protects only
the administrative export and does not make ShopLedger suitable for public access
or real customer data. Existing operators must configure authentication and
migrate their export clients before enabling this version. The old source-code
credential should be treated as exposed; its actual rotation or revocation is
outside this code change.

Run focused tests with `node --test test/reports-export.test.js`. The tests
exercise the registered route handler with a synthetic store, not `data/db.json`.
