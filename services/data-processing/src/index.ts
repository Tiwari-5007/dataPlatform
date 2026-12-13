
import { STORAGE_PATHS } from './config/paths.js';
import { UploadDirectoryWatcher } from './watcher/upload-directory-watcher.js';

const uploadWatcher = new UploadDirectoryWatcher({
  directory: STORAGE_PATHS.uploads,

  stabilityThreshold: 2000,

  pollInterval: 100,

  onFileReady: async (filePath: string) => {
    console.info(`[DataProcessing] Ready for processing: ${filePath}`);

    // The file-processing pipeline will be connected here
    // in our next implementation stage.
  },
});

async function startService(): Promise<void> {
  await uploadWatcher.start();
  console.info('[DataProcessing] Service started successfully');
}

async function shutdown(signal: string): Promise<void> {
  console.info(`[DataProcessing] Received ${signal}`);
  await uploadWatcher.close();
  console.info('[DataProcessing] Service shut down gracefully');
}

process.once('SIGINT', () => {
  void shutdown('SIGINT').catch(console.error);
});

process.once('SIGTERM', () => {
  void shutdown('SIGTERM').catch(console.error);
});

startService().catch((error: unknown) => {
  console.error('[DataProcessing] Startup failed:', error);
  process.exitCode = 1;
});
