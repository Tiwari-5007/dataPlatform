
import { randomUUID } from 'node:crypto';
import { mkdir, rename } from 'node:fs/promises';
import path from 'node:path';

export interface IntakeFile {
  fileId: string;
  originalFileName: string;
  processingPath: string;
}

export interface FileIntakeCoordinatorOptions {
  uploadsDirectory: string;
  processingDirectory: string;
  processedDirectory: string;
  failedDirectory: string;
}

export class FileIntakeCoordinator {
  private readonly uploadsDirectory: string;
  private readonly processingDirectory: string;
  private readonly processedDirectory: string;
  private readonly failedDirectory: string;

  constructor(options: FileIntakeCoordinatorOptions) {
    this.uploadsDirectory = path.resolve(options.uploadsDirectory);
    this.processingDirectory = path.resolve(options.processingDirectory);
    this.processedDirectory = path.resolve(options.processedDirectory);
    this.failedDirectory = path.resolve(options.failedDirectory);
  }

  async initialize(): Promise<void> {
    await Promise.all([
      mkdir(this.uploadsDirectory, { recursive: true }),
      mkdir(this.processingDirectory, { recursive: true }),
      mkdir(this.processedDirectory, { recursive: true }),
      mkdir(this.failedDirectory, { recursive: true }),
    ]);
  }

  /**
   * Claims an XML file by moving it from uploads to processing.
   */
  async claimFile(filePath: string): Promise<IntakeFile> {
    const sourcePath = path.resolve(filePath);

    // Ensure the file is directly inside the uploads directory.
    if (path.dirname(sourcePath) !== this.uploadsDirectory) {
      throw new Error(
        'File must be located directly inside the uploads directory',
      );
    }

    // Only XML files are accepted.
    if (path.extname(sourcePath).toLowerCase() !== '.xml') {
      throw new Error('Only XML files can be claimed');
    }

    const originalFileName = path.basename(sourcePath);
    const fileId = randomUUID();

    // Prefix the original filename to avoid collisions.
    const processingPath = path.join(
      this.processingDirectory,
      `${fileId}-${originalFileName}`,
    );

    await rename(sourcePath, processingPath);

    return {
      fileId,
      originalFileName,
      processingPath,
    };
  }

  async markProcessed(file: IntakeFile): Promise<void> {
    await this.moveFromProcessing(
      file,
      this.processedDirectory,
    );
  }

  async markFailed(file: IntakeFile): Promise<void> {
    await this.moveFromProcessing(
      file,
      this.failedDirectory,
    );
  }

  private async moveFromProcessing(
    file: IntakeFile,
    destinationDirectory: string,
  ): Promise<void> {
    const sourcePath = path.resolve(file.processingPath);

    if (path.dirname(sourcePath) !== this.processingDirectory) {
      throw new Error(
        'File must be located directly inside the processing directory',
      );
    }

    const destinationPath = path.join(
      destinationDirectory,
      path.basename(sourcePath),
    );

    await rename(sourcePath, destinationPath);
  }
}
