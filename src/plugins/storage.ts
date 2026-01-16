import fp from 'fastify-plugin';
import { FastifyPluginAsync } from 'fastify';
import fs from 'fs';
import path from 'path';
import { pipeline } from 'stream';
import util from 'util';

const pump = util.promisify(pipeline);

const UPLOAD_DIR = path.join(process.cwd(), 'uploads');

if (!fs.existsSync(UPLOAD_DIR)) {
  fs.mkdirSync(UPLOAD_DIR);
}

const storagePlugin: FastifyPluginAsync = async (fastify, opts) => {
  fastify.decorate('saveFile', async (file: any, tenantId: string) => {
    const tenantDir = path.join(UPLOAD_DIR, tenantId);
    if (!fs.existsSync(tenantDir)) {
      fs.mkdirSync(tenantDir, { recursive: true });
    }

    // We can use original filename or a uuid.
    // Spec: ./uploads/{tenant_id}/{filename}
    // Beware of collisions, but spec implies filename.
    const filePath = path.join(tenantDir, file.filename);
    await pump(file.file, fs.createWriteStream(filePath));
    return {
      localPath: filePath,
      fileName: file.filename,
      mimeType: file.mimetype
    };
  });

  fastify.decorate('getFile', (tenantId: string, filename: string) => {
      const filePath = path.join(UPLOAD_DIR, tenantId, filename);
      if (fs.existsSync(filePath)) {
          return fs.createReadStream(filePath);
      }
      return null;
  });
};

declare module 'fastify' {
    interface FastifyInstance {
        saveFile: (file: any, tenantId: string) => Promise<{localPath: string, fileName: string, mimeType: string}>;
        getFile: (tenantId: string, filename: string) => fs.ReadStream | null;
    }
}

export default fp(storagePlugin);
