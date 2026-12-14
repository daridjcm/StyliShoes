import mysql from "mysql2/promise";
import type { PoolConnection, ResultSetHeader } from "mysql2/promise";

const pool = mysql.createPool({
  host: process.env.DB_HOST || "localhost",
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_DATABASE || "stylishoes",
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
});

/** SELECT: devuelve las filas tipadas. */
export async function query<T>(
  sql: string,
  params: unknown[] = [],
  connection?: PoolConnection,
): Promise<T[]> {
  const [rows] = connection
    ? await connection.execute(sql, params as any[])
    : await pool.execute(sql, params as any[]);
  return rows as T[];
}

/** INSERT / UPDATE / DELETE: devuelve insertId y affectedRows. */
export async function run(
  sql: string,
  params: unknown[] = [],
  connection?: PoolConnection,
): Promise<ResultSetHeader> {
  const [result] = connection
    ? await connection.execute(sql, params as any[])
    : await pool.execute(sql, params as any[]);
  return result as ResultSetHeader;
}

export async function withTransaction<T>(
  operation: (connection: PoolConnection) => Promise<T>,
): Promise<T> {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    try {
      const result = await operation(connection);
      await connection.commit();
      return result;
    } catch (error) {
      await connection.rollback();
      throw error;
    }
  } finally {
    connection.release();
  }
}

export async function closeDatabasePool(): Promise<void> {
  await pool.end();
}
