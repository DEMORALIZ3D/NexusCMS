import fp from 'fastify-plugin';
import { FastifyPluginAsync } from 'fastify';
import { db } from '../db/connection';
import { tenants } from '../db/schema';
import { eq } from 'drizzle-orm';

// Extend FastifyRequest to include tenant
declare module 'fastify' {
  interface FastifyRequest {
    tenantId?: string;
  }
}

const tenantPlugin: FastifyPluginAsync = async (fastify, opts) => {
  fastify.addHook('preHandler', async (request, reply) => {
    // If it's an auth route, we skip tenant check or handle it differently?
    // The spec says: "extracts x-tenant-slug from headers or validates a JWT containing tenant_id"

    // Check JWT first
    let tenantId: string | undefined;

    try {
      const decoded: any = await request.jwtVerify({ onlyCookie: false });
      // Note: jwtVerify throws if invalid/missing, but we might want to allow public routes (like login)
      // So we catch error.
      if (decoded && decoded.tenantId) {
        tenantId = decoded.tenantId;
      }
    } catch (e) {
      // JWT not present or invalid.
      // Check header.
      const slug = request.headers['x-tenant-slug'] as string;
      if (slug) {
        const tenant = await db.select().from(tenants).where(eq(tenants.slug, slug)).limit(1);
        if (tenant.length > 0) {
          tenantId = tenant[0].id;
        }
      }
    }

    if (tenantId) {
      request.tenantId = tenantId;
    }

    // We don't block here because some routes might not need tenant (like register/login initial)
    // Protected routes will enforce it.
  });
};

export default fp(tenantPlugin);
