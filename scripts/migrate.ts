import { execFileSync } from "node:child_process";
import { Client } from "pg";

// Deployment step, run with the owner of the database: applies migrations and prepares the role the app
// uses, which can read and write rows but cannot change tables, create roles or touch other databases.

const APP_ROLE = "tracking_app";

async function main() {
  const ownerUrl = process.env.DATABASE_MIGRATION_URL;
  const password = process.env.APP_DB_PASSWORD;
  if (!ownerUrl || !password) throw new Error("Faltan DATABASE_MIGRATION_URL y APP_DB_PASSWORD");

  execFileSync("node_modules/.bin/prisma", ["migrate", "deploy"], {
    stdio: "inherit",
    env: { ...process.env, DATABASE_URL: ownerUrl },
  });

  const client = new Client({ connectionString: ownerUrl });
  await client.connect();
  const exists = await client.query("SELECT 1 FROM pg_roles WHERE rolname = $1", [APP_ROLE]);
  const role = client.escapeIdentifier(APP_ROLE);
  const verb = exists.rowCount ? "ALTER" : "CREATE";
  const statements = [
    `${verb} ROLE ${role} LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS
       CONNECTION LIMIT 30 PASSWORD ${client.escapeLiteral(password)}`,
    `ALTER ROLE ${role} SET statement_timeout = '15s'`,
    `ALTER ROLE ${role} SET idle_in_transaction_session_timeout = '30s'`,
    `REVOKE ALL ON SCHEMA public FROM PUBLIC`,
    `GRANT USAGE ON SCHEMA public TO ${role}`,
    `GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO ${role}`,
    `REVOKE ALL ON _prisma_migrations FROM ${role}`,
    `GRANT USAGE ON ALL SEQUENCES IN SCHEMA public TO ${role}`,
  ];
  await client.query("BEGIN");
  for (const statement of statements) await client.query(statement);
  await client.query("COMMIT");
  await client.end();
  console.log("Base lista");
}

main().catch((error: Error) => {
  console.error(error.message);
  process.exit(1);
});
