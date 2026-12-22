import { app } from "./app";
import { pool } from "./config/db";
import { shutdown } from "./lib/shutdown";

// listen() lives here, not in app.ts, so tests can import the app without opening a port
const PORT = Number(process.env.PORT) || 3000;
const server = app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});

// Render sends SIGTERM on deploy; finish in-flight requests and close the pool first
process.on("SIGTERM", () => shutdown(server, pool, process.exit));
process.on("SIGINT", () => shutdown(server, pool, process.exit));
