import fs from "node:fs";
import path from "node:path";
import { getPool } from "./client";
import { loadLocalEnv } from "./env";

async function main(): Promise<void> {
  loadLocalEnv();
  const schemaPath = path.resolve(process.cwd(), "src/db/schema.sql");
  const sql = fs.readFileSync(schemaPath, "utf8");

  const pool = getPool();
  try {
    await pool.query(sql);
    console.log("Base de datos inicializada correctamente.");
  } finally {
    await pool.end();
  }
}

main().catch((err: unknown) => {
  const message = err instanceof Error ? err.message : String(err);
  console.error("Error al inicializar la base de datos:", message);
  process.exit(1);
});
