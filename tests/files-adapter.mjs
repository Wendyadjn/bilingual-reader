import { mkdirSync, writeFileSync, mkdtempSync, readFileSync, statSync, existsSync, unlinkSync, rmSync } from 'node:fs';
import { copyFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = mkdtempSync(join(tmpdir(), 'bilingual-reader-files-'));
export const Paths = {
  cache: { uri: pathToFileURL(join(root, 'cache') + '/').href },
  document: { uri: pathToFileURL(join(root, 'documents') + '/').href },
};
mkdirSync(fileURLToPath(Paths.cache.uri));
mkdirSync(fileURLToPath(Paths.document.uri));

export class File {
  constructor(base, ...parts) {
    this.uri = pathToFileURL(join(fileURLToPath(typeof base === 'string' ? base : base.uri), ...parts)).href;
  }
  get exists() { return existsSync(fileURLToPath(this.uri)); }
  get size() { return statSync(fileURLToPath(this.uri)).size; }
  async bytes() { return readFileSync(fileURLToPath(this.uri)); }
  async digest() { return createHash('sha256').update(await this.bytes()).digest('hex'); }
  async copy(target) { await copyFile(fileURLToPath(this.uri), fileURLToPath(target.uri)); }
  create({ overwrite = false } = {}) { writeFileSync(fileURLToPath(this.uri), '', { flag: overwrite ? 'w' : 'wx' }); }
  write(bytes) { writeFileSync(fileURLToPath(this.uri), bytes); }
  delete() { unlinkSync(fileURLToPath(this.uri)); }
}
export class Directory extends File {
  create() { mkdirSync(fileURLToPath(this.uri), { recursive: true }); }
}
export function cleanupFiles() { rmSync(root, { recursive: true, force: true }); }
