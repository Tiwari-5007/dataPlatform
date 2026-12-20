// import path from 'node:path';

import { STORAGE_PATHS } from './config/paths.js';
import { UploadDirectoryWatcher } from './upload-directory-watcher.js';
import { FileIntakeCoordinator } from './file-intake-coordinator.js';
import { XmlFileParser } from './xml-parser.js';
import { RabbitMQPublisher } from './rabbitmq-publisher.js';
import { ProcessingPipeline } from './processing-pipeline.js';
// import dotenv from 'dotenv';

async function main(): Promise<void> {
  const intake = new FileIntakeCoordinator({
    uploadsDirectory: STORAGE_PATHS.uploads,
    processingDirectory: STORAGE_PATHS.processing,
    processedDirectory: STORAGE_PATHS.processed,
    failedDirectory: STORAGE_PATHS.failed,
  });

  await intake.initialize();

  const publisher = new RabbitMQPublisher();
  await publisher.connect();

  const pipeline = new ProcessingPipeline(
    intake,
    new XmlFileParser({
      ignoreAttributes: false,
    }),
    publisher,
    Number(process.env.PACKET_SIZE ?? 100),
  );

  const watcher = new UploadDirectoryWatcher({
    directory: STORAGE_PATHS.uploads,
    onFileReady: async (filePath) => {
      await pipeline.process(filePath);
    },
  });

  await watcher.start();

  const shutdown = async () => {
    await watcher.close();
    await publisher.close();
  };

  process.once('SIGINT', () => void shutdown());
  process.once('SIGTERM', () => void shutdown());

  console.info('Data Processing service started');
}

main().catch((error: unknown) => {
  console.error('Data Processing startup failed:', error);
  process.exitCode = 1;
});