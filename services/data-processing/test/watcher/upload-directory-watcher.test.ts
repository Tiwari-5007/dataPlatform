
import { afterEach, describe, expect, it, vi } from 'vitest';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { UploadDirectoryWatcher } from '../../src/watcher/upload-directory-watcher.js';

describe('UploadDirectoryWatcher', () => {
  let temporaryDirectory: string | undefined;
  let watcher: UploadDirectoryWatcher | undefined;

  afterEach(async () => {
    await watcher?.close();

    if (temporaryDirectory) {
      await rm(temporaryDirectory, {
        recursive: true,
        force: true,
      });
    }
  });

  it('detects an XML file added to the directory', async () => {
    temporaryDirectory = await mkdtemp(
      path.join(tmpdir(), 'data-processing-'),
    );

    let resolveDetectedFile!: (filePath: string) => void;

    const detectedFile = new Promise<string>((resolve) => {
      resolveDetectedFile = resolve;
    });

    watcher = new UploadDirectoryWatcher({
      directory: temporaryDirectory!,
      stabilityThreshold: 100,
      pollInterval: 50,
      onFileReady: async (filePath) => {
        resolveDetectedFile(filePath);
      },
    });

    await watcher.start();

    const filePath = path.join(
      temporaryDirectory!,
      'orders.xml',
    );

    await writeFile(filePath, '<Orders></Orders>');

    await expect(detectedFile).resolves.toBe(filePath);
  });

  it('ignores files that are not XML files', async () => {
    temporaryDirectory = await mkdtemp(
      path.join(tmpdir(), 'data-processing-'),
    );

    const onFileReady = vi.fn<() => Promise<void>>().mockResolvedValue();

    watcher = new UploadDirectoryWatcher({
      directory: temporaryDirectory!,
      stabilityThreshold: 100,
      pollInterval: 50,
      onFileReady,
    });

    await watcher.start();

    await writeFile(
      path.join(temporaryDirectory!, 'notes.txt'),
      'This is not an XML file',
    );

    await new Promise((resolve) => setTimeout(resolve, 500));

    expect(onFileReady).not.toHaveBeenCalled();
  });

  it('detects XML files already present at startup', async () => {
    temporaryDirectory = await mkdtemp(
      path.join(tmpdir(), 'data-processing-'),
    );

    const filePath = path.join(
      temporaryDirectory!,
      'existing-orders.xml',
    );

    await writeFile(filePath, '<Orders></Orders>');

    let resolveDetectedFile!: (filePath: string) => void;

    const detectedFile = new Promise<string>((resolve) => {
      resolveDetectedFile = resolve;
    });

    watcher = new UploadDirectoryWatcher({
      directory: temporaryDirectory!,
      stabilityThreshold: 100,
      pollInterval: 50,
      onFileReady: async (detectedPath) => {
        resolveDetectedFile(detectedPath);
      },
    });

    await watcher.start();

    await expect(detectedFile).resolves.toBe(filePath);
  });

  it('throws when start is called while the watcher is already running', async () => {
    temporaryDirectory = await mkdtemp(
      path.join(tmpdir(), 'data-processing-'),
    );

    watcher = new UploadDirectoryWatcher({
      directory: temporaryDirectory,
      onFileReady: async () => { },
    });

    await watcher.start();

    await expect(watcher.start()).rejects.toThrow(
      'Watcher is already running',
    );
  });

  it('does nothing when close is called before start', async () => {
    temporaryDirectory = await mkdtemp(
      path.join(tmpdir(), 'data-processing-'),
    );

    watcher = new UploadDirectoryWatcher({
      directory: temporaryDirectory,
      onFileReady: async () => { },
    });

    await expect(watcher.close()).resolves.toBeUndefined();
  });

  it('logs an error when file handling fails', async () => {
    temporaryDirectory = await mkdtemp(
      path.join(tmpdir(), 'data-processing-'),
    );

    const error = new Error('File processing failed');
    const consoleError = vi
      .spyOn(console, 'error')
      .mockImplementation(() => { });

    watcher = new UploadDirectoryWatcher({
      directory: temporaryDirectory,
      stabilityThreshold: 100,
      pollInterval: 50,
      onFileReady: async () => {
        throw error;
      },
    });

    await watcher.start();

    await writeFile(
      path.join(temporaryDirectory, 'orders.xml'),
      '<Orders></Orders>',
    );

    await vi.waitFor(() => {
      expect(consoleError).toHaveBeenCalledWith(
        expect.stringContaining(
          '[UploadWatcher] File handling failed:',
        ),
        error,
      );

      expect(consoleError.mock.calls[0]?.[0]).toContain(
        'orders.xml',
      );
    });

    consoleError.mockRestore();
  });

  it('logs errors emitted by Chokidar', async () => {
    temporaryDirectory = await mkdtemp(
      path.join(tmpdir(), 'data-processing-'),
    );

    const consoleError = vi
      .spyOn(console, 'error')
      .mockImplementation(() => { });

    watcher = new UploadDirectoryWatcher({
      directory: temporaryDirectory,
      onFileReady: async () => { },
    });

    await watcher.start();

    const error = new Error('Watcher failure');

    const internalWatcher = (
      watcher as unknown as {
        watcher?: {
          emit: (event: 'error', error: Error) => boolean;
        };
      }
    ).watcher;

    internalWatcher?.emit('error', error);

    expect(consoleError).toHaveBeenCalledWith(
      '[UploadWatcher] Watcher error:',
      error,
    );

    consoleError.mockRestore();
  });
});
