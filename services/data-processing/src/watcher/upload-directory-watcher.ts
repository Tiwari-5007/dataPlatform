import { watch, type FSWatcher } from 'chokidar';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';

interface UploadDirectoryWatcherOptions {
    directory: string;
    stabilityThreshold?: number;
    pollInterval?: number;
    onFileReady: (filePath: string) => Promise<void>;
}

export class UploadDirectoryWatcher {
    private watcher: FSWatcher | undefined = undefined;
    private readonly activeFiles = new Set<string>();
    private readonly activeTasks = new Set<Promise<void>>();

    constructor(
        private readonly options: UploadDirectoryWatcherOptions
    ) { }

    async start() {
        if (this.watcher) {
            throw new Error('Watcher is already running');
        }

        await mkdir(this.options.directory, { recursive: true });

        this.watcher = watch(this.options.directory, {
            persistent: true,
            ignoreInitial: false,
            depth: 0,
            awaitWriteFinish: {
                stabilityThreshold: this.options.stabilityThreshold ?? 2000,
                pollInterval: this.options.pollInterval ?? 100
            }
        });

        this.watcher.on('add', (filePath) => {
            const task = this.handleFileAdded(filePath);

            this.activeTasks.add(task);

            void task.finally(() => {
                this.activeTasks.delete(task);
            });
        });

        this.watcher.on('error', (error) => {
            console.error('[UploadWatcher] Watcher error:', error);
        });

        await new Promise<void>((resolve, reject) => {
            this.watcher?.once('ready', resolve);

            this.watcher?.once('error', reject);
        });

        console.info(
            `[UploadWatcher] Watching directory: ${this.options.directory}`,
        );

    }

    private async handleFileAdded(filePath: string): Promise<void> {
        if (path.extname(filePath).toLowerCase() !== '.xml') {
            return;
        }

        const normalizedPath = path.resolve(filePath);

        if (this.activeFiles.has(normalizedPath)) {
            return;
        }

        this.activeFiles.add(normalizedPath);

        console.info(`[UploadWatcher] XML file detected: ${normalizedPath}`);

        try {
            await this.options.onFileReady(normalizedPath);
        } catch (error) {
            console.error(
                `[UploadWatcher] File handling failed: ${normalizedPath}`,
                error,
            );
        } finally {
            this.activeFiles.delete(normalizedPath);
        }
    }

    async close(): Promise<void> {
        if (!this.watcher) {
            return;
        }

        await this.watcher.close();

        await Promise.allSettled([...this.activeTasks]);

        this.watcher = undefined;

        console.info('[UploadWatcher] Watcher stopped');
    }
}