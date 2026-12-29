// A throwaway Postgres for local development, no install needed: npm run db:local
import { PGlite } from "@electric-sql/pglite";
import { PGLiteSocketServer } from "@electric-sql/pglite-socket";

const db = await PGlite.create(process.env.LOCAL_DB_DIR ?? "./.local-db");
const server = new PGLiteSocketServer({ db, port: 5499, host: "127.0.0.1", maxConnections: 20 });
await server.start();
console.log("postgres://postgres@127.0.0.1:5499/postgres");
process.on("SIGINT", async () => {
  await server.stop();
  await db.close();
  process.exit(0);
});
