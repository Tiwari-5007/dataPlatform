import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { mkdir, mkdtemp, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { FileIntakeCoordinator, type FileIntakeCoordinatorOptions } from '../src/file-intake-coordinator.js';

describe('FileIntakeCoordinator', () => {
  let temporaryDirectory: string;
  let options: FileIntakeCoordinatorOptions;
  let coordinator: FileIntakeCoordinator;

  beforeEach(async () => {
    temporaryDirectory = await mkdtemp(
      path.join(tmpdir(), 'file-intake-coordinator-'),
    );

    options = {
      uploadsDirectory: path.join(temporaryDirectory, 'uploads'),
      processingDirectory: path.join(temporaryDirectory, 'processing'),
      processedDirectory: path.join(temporaryDirectory, 'processed'),
      failedDirectory: path.join(temporaryDirectory, 'failed'),
    };

    coordinator = new FileIntakeCoordinator(options);
  });

  afterEach(async () => {
    await rm(temporaryDirectory, {
      recursive: true,
      force: true,
    });
  });

  it('creates all intake directories and can be initialized repeatedly', async () => {
    await coordinator.initialize();
    await coordinator.initialize();

    for (const directory of Object.values(options)) {
      const directoryStats = await stat(directory);
      expect(directoryStats.isDirectory()).toBe(true);
    }
  });

  it('claims an XML file and moves it into processing', async () => {
    await coordinator.initialize();

    const sourcePath = path.join(options.uploadsDirectory, 'orders.XML');
    await writeFile(sourcePath, '<Orders></Orders>');

    const intakeFile = await coordinator.claimFile(sourcePath);

    expect(intakeFile.fileId).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
    );
    expect(intakeFile.originalFileName).toBe('orders.XML');
    expect(path.dirname(intakeFile.processingPath)).toBe(
      options.processingDirectory,
    );
    expect(path.basename(intakeFile.processingPath)).toBe(
      `${intakeFile.fileId}-orders.XML`,
    );
    await expect(readFile(sourcePath)).rejects.toThrow();
    await expect(readFile(intakeFile.processingPath)).resolves.toStrictEqual(
      Buffer.from('<Orders></Orders>'),
    );
  });

  it('rejects XML files outside the uploads directory', async () => {
    await coordinator.initialize();

    const nestedDirectory = path.join(
      options.uploadsDirectory,
      'nested',
    );
    await mkdir(nestedDirectory);

    const sourcePath = path.join(nestedDirectory, 'orders.xml');
    await writeFile(sourcePath, '<Orders></Orders>');

    await expect(coordinator.claimFile(sourcePath)).rejects.toThrow(
      'File must be located directly inside the uploads directory',
    );
    await expect(readFile(sourcePath)).resolves.toStrictEqual(
      Buffer.from('<Orders></Orders>'),
    );
  });

  it('rejects files that are not XML', async () => {
    await coordinator.initialize();

    const sourcePath = path.join(options.uploadsDirectory, 'orders.txt');
    await writeFile(sourcePath, 'not XML');

    await expect(coordinator.claimFile(sourcePath)).rejects.toThrow(
      'Only XML files can be claimed',
    );
    await expect(readFile(sourcePath)).resolves.toStrictEqual(
      Buffer.from('not XML'),
    );
  });

  it('moves a claimed file to the processed directory', async () => {
    await coordinator.initialize();

    const sourcePath = path.join(options.uploadsDirectory, 'orders.xml');
    await writeFile(sourcePath, '<Orders></Orders>');
    const intakeFile = await coordinator.claimFile(sourcePath);

    await coordinator.markProcessed(intakeFile);

    const processedPath = path.join(
      options.processedDirectory,
      path.basename(intakeFile.processingPath),
    );
    await expect(readFile(processedPath)).resolves.toStrictEqual(
      Buffer.from('<Orders></Orders>'),
    );
    await expect(readFile(intakeFile.processingPath)).rejects.toThrow();
  });

  it('moves a claimed file to the failed directory', async () => {
    await coordinator.initialize();

    const sourcePath = path.join(options.uploadsDirectory, 'orders.xml');
    await writeFile(sourcePath, '<Orders></Orders>');
    const intakeFile = await coordinator.claimFile(sourcePath);

    await coordinator.markFailed(intakeFile);

    const failedPath = path.join(
      options.failedDirectory,
      path.basename(intakeFile.processingPath),
    );
    await expect(readFile(failedPath)).resolves.toStrictEqual(
      Buffer.from('<Orders></Orders>'),
    );
    await expect(readFile(intakeFile.processingPath)).rejects.toThrow();
  });

  it('rejects completion paths outside the processing directory', async () => {
    await coordinator.initialize();

    const invalidFile = {
      fileId: 'file-id',
      originalFileName: 'orders.xml',
      processingPath: path.join(
        options.uploadsDirectory,
        'file-id-orders.xml',
      ),
    };

    await expect(coordinator.markProcessed(invalidFile)).rejects.toThrow(
      'File must be located directly inside the processing directory',
    );
  });
});
