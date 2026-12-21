import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import postgres from "postgres";
import { config } from "dotenv";
import { assertDatabaseTargetAuthorized } from "./safety";

config({ path: ".env.local" });

async function run() {
  const url = process.env.DATABASE_URL;
  assertDatabaseTargetAuthorized(url, "db:migrate");

  const client = postgres(url!, { max: 1 });
  const db = drizzle(client);

  await migrate(db, { migrationsFolder: "./infrastructure/db/migrations" });
  await client.end();
  console.log("Migrations applied.");
}

run().catch((error) => {
  console.error(error);
  process.exit(1);
});
