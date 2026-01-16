import { Pool } from 'pg';
import dotenv from 'dotenv';
import { db } from './db/connection';
import { tenants } from './db/schema';

dotenv.config();

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});

const runMigrations = async () => {
  const client = await pool.connect();
  try {
    console.log('Migrating public schema...');

    // Public Schema
    await client.query(`
      CREATE TABLE IF NOT EXISTS public.tenants (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        name TEXT NOT NULL,
        slug TEXT NOT NULL UNIQUE,
        api_key TEXT NOT NULL,
        created_at TIMESTAMP DEFAULT NOW()
      );
    `);

    await client.query(`
      CREATE TABLE IF NOT EXISTS public.users (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        email TEXT NOT NULL UNIQUE,
        password_hash TEXT NOT NULL,
        tenant_id UUID REFERENCES public.tenants(id),
        created_at TIMESTAMP DEFAULT NOW()
      );
    `);

    console.log('Public schema migrated.');

    // Fetch all tenants
    const allTenants = await db.select().from(tenants);

    for (const tenant of allTenants) {
      const schemaName = `tenant_${tenant.id.replace(/-/g, '_')}`;
      console.log(`Migrating tenant schema: ${schemaName}`);

      await client.query(`CREATE SCHEMA IF NOT EXISTS ${schemaName}`);

      await client.query(`
        CREATE TABLE IF NOT EXISTS ${schemaName}.content (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          title TEXT NOT NULL,
          body TEXT,
          created_at TIMESTAMP DEFAULT NOW(),
          updated_at TIMESTAMP DEFAULT NOW()
        );
      `);

      await client.query(`
        CREATE TABLE IF NOT EXISTS ${schemaName}.assets (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          file_name TEXT NOT NULL,
          mime_type TEXT NOT NULL,
          local_path TEXT NOT NULL,
          size INTEGER NOT NULL,
          created_at TIMESTAMP DEFAULT NOW()
        );
      `);
    }

    console.log('All migrations completed.');
  } catch (err) {
    console.error('Migration failed:', err);
    process.exit(1);
  } finally {
    client.release();
    await pool.end();
  }
};

runMigrations();
