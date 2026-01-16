import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import { pgSchema } from 'drizzle-orm/pg-core';
import { createContentTable, createAssetsTable, publicSchema, tenants, users } from './schema';
import dotenv from 'dotenv';

dotenv.config();

if (!process.env.DATABASE_URL) {
  throw new Error('DATABASE_URL is not defined');
}

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});

export const db = drizzle(pool, { schema: { tenants, users } });

export const getTenantSchemaName = (tenantId: string) => `tenant_${tenantId.replace(/-/g, '_')}`;

export const getTenantSchema = (tenantId: string) => {
  const schemaName = getTenantSchemaName(tenantId);
  const tenantSchema = pgSchema(schemaName);
  return {
    content: createContentTable(tenantSchema),
    assets: createAssetsTable(tenantSchema),
  };
};

export type TenantSchema = ReturnType<typeof getTenantSchema>;

export const getTenantDb = (tenantId: string) => {
  return {
    db,
    schema: getTenantSchema(tenantId),
  };
};
