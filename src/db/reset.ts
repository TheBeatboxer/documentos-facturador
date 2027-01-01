import { getPool } from "./client";
import { loadLocalEnv } from "./env";

async function main(): Promise<void> {
  loadLocalEnv();
  const pool = getPool();
  try {
    await pool.query("BEGIN");
    await pool.query("TRUNCATE TABLE attempts, invoice_lines, invoices CASCADE");
    await pool.query(
      `INSERT INTO counters (name, value)
       VALUES ('invoice_number', 0)
       ON CONFLICT (name) DO UPDATE SET value = 0`
    );
    await pool.query("COMMIT");
    console.log("Base de datos reiniciada correctamente (contador en 0).");
  } catch (error) {
    await pool.query("ROLLBACK");
    throw error;
  } finally {
    await pool.end();
  }
}

main().catch((err: unknown) => {
  const message = err instanceof Error ? err.message : String(err);
  console.error("Error al reiniciar la base de datos:", message);
  process.exit(1);
});
