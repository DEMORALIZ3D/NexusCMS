import { FastifyInstance } from 'fastify';
import { db } from '../db/connection';
import { users, tenants } from '../db/schema';
import bcrypt from 'bcryptjs';
import { eq } from 'drizzle-orm';
import { v4 as uuidv4 } from 'uuid';
import { Pool } from 'pg';

export default async function authRoutes(fastify: FastifyInstance) {

  fastify.post('/auth/register', async (request, reply) => {
    const { email, password, tenantName, tenantSlug } = request.body as any;

    if (!email || !password || !tenantName || !tenantSlug) {
      return reply.code(400).send({ message: 'Missing fields' });
    }

    // Check if tenant slug exists
    const existingTenant = await db.select().from(tenants).where(eq(tenants.slug, tenantSlug));
    if (existingTenant.length > 0) {
      return reply.code(409).send({ message: 'Tenant slug already exists' });
    }

    // Check if user exists (globally unique email for simplicity, or scoped? Spec says public schema users, so global)
    const existingUser = await db.select().from(users).where(eq(users.email, email));
    if (existingUser.length > 0) {
        return reply.code(409).send({ message: 'User already exists' });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const tenantId = uuidv4();
    const apiKey = uuidv4();

    // Transaction to create tenant, user, and schema
    // Drizzle doesn't support transactions across schema creation easily if using pool directly for schema DDL?
    // We can use db.transaction.

    try {
        await db.transaction(async (tx) => {
             // 1. Create Tenant
             await tx.insert(tenants).values({
                 id: tenantId,
                 name: tenantName,
                 slug: tenantSlug,
                 apiKey: apiKey
             });

             // 2. Create User
             const userId = uuidv4();
             await tx.insert(users).values({
                 id: userId,
                 email,
                 passwordHash: hashedPassword,
                 tenantId: tenantId
             });
        });

        // 3. Create Schema and Tables (Must be done outside transaction if DDL in transaction issues? Postgres supports DDL in trans but creating schema inside function?)
        // Let's do it.
        const pool = new Pool({ connectionString: process.env.DATABASE_URL });
        const client = await pool.connect();
        try {
             const schemaName = `tenant_${tenantId.replace(/-/g, '_')}`;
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
        } finally {
            client.release();
            await pool.end();
        }

        return reply.code(201).send({ message: 'Registered successfully', tenantId });

    } catch (e) {
        request.log.error(e);
        return reply.code(500).send({ message: 'Registration failed' });
    }
  });

  fastify.post('/auth/login', async (request, reply) => {
    const { email, password } = request.body as any;

    const userResult = await db.select().from(users).where(eq(users.email, email)).limit(1);
    const user = userResult[0];

    if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
      return reply.code(401).send({ message: 'Invalid email or password' });
    }

    const token = fastify.jwt.sign({ id: user.id, email: user.email, tenantId: user.tenantId || '' });
    return { token };
  });
}
