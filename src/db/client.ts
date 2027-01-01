import { Pool, type PoolClient, type QueryResult, type QueryResultRow } from "pg";

const globalForPg = globalThis as unknown as {
  pgPool: Pool | undefined;
};

function getValidatedSchema(): string | null {
  const schema = process.env.DB_SCHEMA?.trim();
  if (!schema) return null;
  if (!/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(schema)) {
    throw new Error("Nombre de esquema DB_SCHEMA inválido.");
  }
  return schema;
}

/**
 * Obtiene o inicializa el pool de conexiones a PostgreSQL.
 */
export function getPool(): Pool {
  if (globalForPg.pgPool) {
    return globalForPg.pgPool;
  }

  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("Falta la variable de entorno DATABASE_URL.");
  }

  const pool = new Pool({
    connectionString,
    max: 5,
  });

  if (process.env.NODE_ENV !== "production") {
    globalForPg.pgPool = pool;
  }

  return pool;
}

/**
 * Ejecuta una consulta SQL parametrizada usando el pool compartido.
 * Si DB_SCHEMA está definido, aísla la consulta en ese esquema.
 */
export async function query<T extends QueryResultRow = QueryResultRow>(
  text: string,
  params?: unknown[]
): Promise<QueryResult<T>> {
  const schema = getValidatedSchema();
  if (!schema) {
    return getPool().query<T>(text, params);
  }

  const client = await getPool().connect();
  try {
    await client.query(`SET search_path TO "${schema}", public`);
    return await client.query<T>(text, params);
  } finally {
    client.release();
  }
}

/**
 * Ejecuta una operación dentro de una transacción PostgreSQL.
 * Si DB_SCHEMA está definido, aísla la transacción en ese esquema.
 */
export async function withTransaction<T>(
  fn: (client: PoolClient) => Promise<T>
): Promise<T> {
  const schema = getValidatedSchema();
  const client = await getPool().connect();
  try {
    await client.query("BEGIN");
    if (schema) {
      await client.query(`SET LOCAL search_path TO "${schema}", public`);
    }
    const result = await fn(client);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}
