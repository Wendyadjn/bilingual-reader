import { mkdir, writeFile } from 'node:fs/promises';
import { makeEpub } from '../tests/fixture.mjs';

await mkdir(new URL('../local-data/', import.meta.url), { recursive: true });
await writeFile(new URL('../local-data/reader-sample.epub', import.meta.url), await makeEpub());
console.log('已生成 local-data/reader-sample.epub，可通过 AirDrop 传到 iPhone 的“文件”中。');
