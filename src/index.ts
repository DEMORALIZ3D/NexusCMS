import Fastify from 'fastify';
import multipart from '@fastify/multipart';
import mercurius from 'mercurius';
import authPlugin from './plugins/auth';
import tenantPlugin from './plugins/tenant';
import storagePlugin from './plugins/storage';
import authRoutes from './routes/auth';
import fileRoutes from './routes/files';
import { schema } from './graphql/schema';
import { resolvers } from './graphql/resolvers';
import dotenv from 'dotenv';

dotenv.config();

const fastify = Fastify({
  logger: true,
});

// Register Plugins
fastify.register(multipart);
fastify.register(authPlugin);
fastify.register(tenantPlugin);
fastify.register(storagePlugin);

// Register Routes
fastify.register(authRoutes);
fastify.register(fileRoutes);

// Register GraphQL
fastify.register(mercurius, {
  schema,
  resolvers,
  context: (request, reply) => {
    return {
      tenantId: request.tenantId, // Injected by tenantPlugin
    };
  },
  graphiql: true,
});

const start = async () => {
  try {
    await fastify.listen({ port: 3000, host: '0.0.0.0' });
  } catch (err) {
    fastify.log.error(err);
    process.exit(1);
  }
};

start();
