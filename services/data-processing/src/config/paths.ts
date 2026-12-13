
import path from 'node:path';

const projectRoot = path.resolve(process.cwd(), '../..');

export const STORAGE_PATHS = {
  uploads: path.resolve(
    process.env.UPLOAD_DIR ?? path.join(projectRoot, 'storage/uploads'),
  ),

  processing: path.join(projectRoot, 'storage/processing'),

  processed: path.join(projectRoot, 'storage/processed'),

  failed: path.join(projectRoot, 'storage/failed'),
} as const;
