import { config } from "dotenv";
import { assertDatabaseTargetAuthorized } from "./safety";

config({ path: ".env.local" });

// Guard for CLI tools that open their own connection (drizzle-kit).
try {
  assertDatabaseTargetAuthorized(process.env.DATABASE_URL, process.argv[2] ?? "database operation");
} catch (error) {
  console.error((error as Error).message);
  process.exit(1);
}
