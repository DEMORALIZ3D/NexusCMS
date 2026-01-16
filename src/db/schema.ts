import { pgSchema, pgTable, uuid, text, timestamp, integer } from 'drizzle-orm/pg-core';

// Public Schema
export const publicSchema = pgSchema('public');

export const tenants = publicSchema.table('tenants', {
  id: uuid('id').defaultRandom().primaryKey(),
  name: text('name').notNull(),
  slug: text('slug').notNull().unique(),
  apiKey: text('api_key').notNull(),
  createdAt: timestamp('created_at').defaultNow(),
});

export const users = publicSchema.table('users', {
  id: uuid('id').defaultRandom().primaryKey(),
  email: text('email').notNull().unique(),
  passwordHash: text('password_hash').notNull(),
  tenantId: uuid('tenant_id').references(() => tenants.id),
  createdAt: timestamp('created_at').defaultNow(),
});

// Template for Tenant Schema functions
// We will create these schemas dynamically at runtime, but we define the structure here.

export const createContentTable = (schema: any) => schema.table('content', {
  id: uuid('id').defaultRandom().primaryKey(),
  title: text('title').notNull(),
  body: text('body'), // Text/Markdown
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

export const createAssetsTable = (schema: any) => schema.table('assets', {
  id: uuid('id').defaultRandom().primaryKey(),
  fileName: text('file_name').notNull(),
  mimeType: text('mime_type').notNull(),
  localPath: text('local_path').notNull(),
  size: integer('size').notNull(),
  createdAt: timestamp('created_at').defaultNow(),
});
