# MongoDB Atlas Connection Audit

Date: 2026-12-06

## Scope

Reviewed the API's Mongoose connection configuration in the server bootstrap and both database seed entry points. The configured URI was inspected without printing credentials. It uses the Atlas `mongodb+srv` scheme and the standard `retryWrites=true&w=majority` options. No URI TLS/SSL overrides were present.

## Changes made

Added a shared connection options object at `apps/api/src/database/connection-options.js` and applied it to the API startup, admin seed, and product taxonomy seed:

| Option | Value | Reason |
| --- | ---: | --- |
| `serverSelectionTimeoutMS` | `30000` | Restores the MongoDB driver's normal selection window and allows time for Atlas replica-set elections/failover. |
| `maxPoolSize` | `20` | Bounds application sockets per server per process for this API. Monitoring sockets are separate. |
| `minPoolSize` | `0` | Avoids holding idle application sockets open. |

No `tls`, `ssl`, `tlsInsecure`, `directConnection`, or custom CA options were added. Atlas SRV connection strings enable TLS by default; leaving TLS options unset allows the driver to negotiate using Node's supported TLS defaults and system trust store.

The API now starts listening before its initial MongoDB connection succeeds and retries failed initial connections with a capped exponential delay. `/health/live` remains available, while `/health/ready` and database-backed `/api/v1` routes return `503 DATABASE_UNAVAILABLE` until MongoDB is connected. After a successful connection, Mongoose manages normal reconnection behavior.

## What was wrong

The API bootstrap explicitly set `serverSelectionTimeoutMS` to 10 seconds, below the driver's 30-second default. A short timeout can surface `MongoServerSelectionError` during replica-set elections or transient Atlas/network delays. The seed scripts did not consistently share connection settings. The connection pool was implicit, which means the driver's default maximum of 100 connections per server was used rather than a documented application-level bound.

These configuration issues can affect server selection behavior and resource usage. They do **not** explain the TLS `internal error` conclusively. The inspected application configuration had no unsupported MongoDB TLS/SSL option to remove, and changing the selection timeout or pool size cannot repair a TLS handshake failure. The updated settings therefore improve consistency and resilience but do not prove that the remote TLS alert is resolved.

If the TLS alert persists, check the Atlas cluster state, Atlas Network Access IP allowlist, whether the deployed environment permits outbound Atlas connections, and that the deployed secret is the current Atlas-generated SRV URI. Also check for TLS-inspecting proxies/firewalls and ensure the runtime trusts the required system certificate authorities. Do not enable insecure TLS options to work around the error.

## Runtime compatibility

The environment inspected for this audit reports Node.js `v24.15.0`, Mongoose `9.13.2`, and MongoDB Node.js driver `7.9.1` (Mongoose's installed driver dependency). Mongoose 9 requires Node.js 20.19.0 or later, and MongoDB Node.js driver 7.x supports Node.js 24.x, so these installed versions are in the supported range.

## References

- [Mongoose connections](https://mongoosejs.com/docs/connections.html) — server selection timeout and connection pool defaults.
- [Mongoose TLS/SSL](https://mongoosejs.com/docs/tutorials/ssl.html) — TLS configuration and SRV behavior.
- [Mongoose 9 migration guide](https://mongoosejs.com/docs/migrating_to_9.html) — Node.js runtime requirement.
- [MongoDB Node.js driver compatibility](https://www.mongodb.com/docs/drivers/compatibility/?all-languages=c&interface=driver) — driver and Node.js version support.
- [MongoDB Atlas driver connection](https://www.mongodb.com/docs/atlas/driver-connection/) — recommended Atlas driver connection setup.
- [MongoDB Node.js connection pools](https://www.mongodb.com/docs/drivers/node/current/connect/connection-pools/) — pool sizing and monitoring sockets.
- [MongoDB Atlas security FAQ](https://www.mongodb.com/docs/atlas/reference/faq/security/) — Atlas TLS requirements.

## Verification

The configuration was checked to confirm all `mongoose.connect()` entry points use the shared options and no Mongo TLS/SSL overrides are present. Installed versions were read from the local dependency tree. A successful Atlas ping/operation was not established by this source-level configuration review; runtime connectivity still depends on the Atlas cluster and network configuration.
