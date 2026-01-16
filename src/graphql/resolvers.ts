import { db, getTenantDb } from '../db/connection';
import { tenants } from '../db/schema';
import { eq, inArray } from 'drizzle-orm';

export const resolvers = {
  Query: {
    hello: () => 'world',
    getContent: async (_: any, args: any, context: any) => {
      const { tenantId } = context;
      if (!tenantId) throw new Error('Tenant context missing');

      const { db: tenantDb, schema } = getTenantDb(tenantId);
      const content = await tenantDb.select().from(schema.content);

      // Collect all Asset IDs from all content
      const assetIds = new Set<string>();
      content.forEach((c: any) => {
        if (c.body) {
          const matches = c.body.matchAll(/\[\[asset:([a-f0-9\-]+)\]\]/g);
          for (const match of matches) {
            assetIds.add(match[1]);
          }
        }
      });

      const assetMap = new Map<string, string>();
      if (assetIds.size > 0) {
        const assets = await tenantDb.select().from(schema.assets).where(inArray(schema.assets.id, Array.from(assetIds)));
        assets.forEach((a: any) => {
           // Construct URL. In production, this should be a full URL or absolute path.
           // Since we serve at /files/:filename (but strictly we need tenant context),
           // The client will use this URL. The client needs to send Auth headers usually.
           // URL: /files/filename
           assetMap.set(a.id, `/files/${a.fileName}`);
        });
      }

      return content.map((c: any) => {
        if (c.body) {
          c.body = c.body.replace(/\[\[asset:([a-f0-9\-]+)\]\]/g, (match: string, assetId: string) => {
            return assetMap.get(assetId) || match;
          });
        }
        return c;
      });
    },
  },
  Mutation: {
    createContent: async (_: any, { title, body }: any, context: any) => {
      const { tenantId } = context;
      if (!tenantId) throw new Error('Tenant context missing');

      const { db: tenantDb, schema } = getTenantDb(tenantId);
      const result = await tenantDb.insert(schema.content).values({
          title,
          body
      }).returning();

      return (result as any[])[0];
    }
  }
};
