import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import * as schema from '../shared/schema';
import pg from 'pg';

// Create PostgreSQL connection
const connectionString = process.env.DATABASE_URL || 'postgres://postgres:postgres@localhost:5432/postgres';
const client = postgres(connectionString, { max: 1 });
export const db = drizzle(client, { schema });

// Create a pg Pool for direct SQL queries when needed
export const pgPool = new pg.Pool({ connectionString });

// Export the postgres-js client for direct access
export { client };