# SupportFlow

SupportFlow is a customer support and ticket management project. Phase 1 contains a React development client, an Express API, and the MongoDB connection layer. The client displays the API's current readiness.

## Local setup

Use Node.js 24 and npm. Run the commands from the project root in PowerShell.

```powershell
npm.cmd --prefix client ci
npm.cmd --prefix server ci
Copy-Item server/.env.example server/.env
```

Set `MONGODB_URI` in `server/.env` to the Atlas connection URI for the development database. Use an Atlas database user and allow your development machine's network in Atlas. Keep the URI in your local environment file and share the placeholder `server/.env.example` when documenting setup.

Start the server and the client in separate terminals.

```powershell
npm.cmd --prefix server start
npm.cmd --prefix client run dev -- --host 127.0.0.1 --strictPort
```

Open `http://127.0.0.1:5173`. Vite proxies `/api` requests to `http://127.0.0.1:3000`. If you change the API's `PORT`, set `SUPPORTFLOW_API_ORIGIN` in the terminal that starts Vite to the corresponding origin. The proxy applies to the Vite development server. Production deployment will need to route the frontend's relative `/api` requests to Express.

## Health checks

| Endpoint | Response |
| --- | --- |
| `GET /api/health/live` | `200 {"status":"alive"}` when the HTTP process responds. |
| `GET /api/health/ready` | `200 {"status":"ready"}` when the Mongoose connection is active and the MongoDB primary answers a ping. |
| `GET /api/health/ready` | `503 {"status":"unavailable"}` when the database connection or ping is unavailable. |

Startup validates the MongoDB URI and port, connects to the database, and then binds the API to loopback. A startup failure exits with a safe diagnostic. After startup, readiness uses a bounded ping on each request, so it can reflect a later database outage and recovery independently of liveness.

## Verification

```powershell
npm.cmd --prefix server test
npm.cmd --prefix client run build
curl.exe -i http://127.0.0.1:5173/api/health/live
curl.exe -i http://127.0.0.1:5173/api/health/ready
```

The Jest and Supertest tests cover request handling, configuration validation, and database availability transitions without Atlas credentials. With both programs running, the curl commands exercise the Vite proxy. In Postman, use the same URLs and compare their status and JSON against the table. The standalone client build is written to `client/dist/`.

## Architecture

`server/src/app.js` composes Express routes and middleware. `server/src/server.js` owns process configuration, database startup, and the HTTP listener. Health routes dispatch to a controller, and the database adapter owns the MongoDB probe. This keeps the backend in one process and lets the request tests build the real Express app with a controlled database check.
