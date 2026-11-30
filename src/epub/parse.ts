import JSZip from 'jszip';
import { XMLParser, XMLValidator } from 'fast-xml-parser';
import type { Chapter, Paragraph, ParsedBook } from '../types/book';

export const MAX_EPUB_BYTES = 20 * 1024 * 1024;
const MAX_ENTRY_BYTES = 10 * 1024 * 1024;
type XmlNode = { [key: string]: XmlNode[] | string | Record<string, string> };
const parser = new XMLParser({
  preserveOrder: true, ignoreAttributes: false, removeNSPrefix: true,
  parseTagValue: false, trimValues: false, htmlEntities: true,
});

// shortcut: JSZip holds the archive in memory; use a streaming parser before supporting larger books.
function checkArchive(bytes: Uint8Array) {
  if (bytes.length > MAX_EPUB_BYTES) throw new Error('图书超过 20 MB，当前版本暂不支持。');
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let end = bytes.length - 22;
  for (; end >= Math.max(0, bytes.length - 65557); end--) {
    if (view.getUint32(end, true) === 0x06054b50 && end + 22 + view.getUint16(end + 20, true) === bytes.length) break;
  }
  if (end < 0 || end < bytes.length - 65557) throw new Error('文件不是有效的 EPUB ZIP 压缩包。');
  const count = view.getUint16(end + 10, true);
  const size = view.getUint32(end + 12, true);
  let offset = view.getUint32(end + 16, true);
  const start = offset;
  if (view.getUint32(end + 4, true) !== 0 || view.getUint16(end + 8, true) !== count || count === 65535 || size === 0xffffffff || offset === 0xffffffff) {
    throw new Error('暂不支持分卷或 ZIP64 格式的 EPUB。');
  }
  if (!count || count > 3000 || offset + size !== end) throw new Error('压缩包目录无效或文件数量过多。');
  let total = 0;
  for (let i = 0; i < count; i++) {
    if (offset + 46 > end || view.getUint32(offset, true) !== 0x02014b50) throw new Error('压缩包目录损坏。');
    const unpacked = view.getUint32(offset + 24, true);
    total += unpacked;
    if (unpacked > MAX_ENTRY_BYTES || total > 80 * 1024 * 1024) throw new Error('解压内容过大，当前版本无法导入。');
    if (view.getUint16(offset + 8, true) & 1) throw new Error('暂不支持加密 EPUB。');
    offset += 46 + view.getUint16(offset + 28, true) + view.getUint16(offset + 30, true) + view.getUint16(offset + 32, true);
  }
  if (offset !== start + size) throw new Error('压缩包目录损坏。');
}

function xml(source: string, path: string): XmlNode[] {
  if (/<!ENTITY\b/i.test(source) || /<!DOCTYPE[^>]*\[/i.test(source)) throw new Error(`${path} 含有不支持的自定义实体。`);
  const valid = XMLValidator.validate(source);
  if (valid !== true) throw new Error(`${path} 的 XML/XHTML 格式不完整（第 ${valid.err.line} 行）。`);
  return parser.parse(source) as XmlNode[];
}

function children(node: XmlNode, tag: string): XmlNode[] {
  const value = node[tag];
  return Array.isArray(value) ? value : [];
}

function find(nodes: XmlNode[], tag: string): XmlNode[] {
  return nodes.flatMap(node => {
    if (Array.isArray(node[tag])) return [node];
    return Object.values(node).flatMap(value => Array.isArray(value) ? find(value, tag) : []);
  });
}

function attr(node: XmlNode, name: string) {
  return (node[':@'] as Record<string, string> | undefined)?.[`@_${name}`] ?? '';
}

function plain(nodes: XmlNode[]): string {
  return nodes.map(node => {
    if (typeof node['#text'] === 'string') return node['#text'];
    if ('br' in node) return '\n';
    return Object.entries(node).map(([tag, value]) =>
      ['script', 'style', 'head', 'svg'].includes(tag) ? '' : Array.isArray(value) ? plain(value) : '',
    ).join('');
  }).join('');
}

function clean(text: string) {
  return text.replace(/[\t\r\f \u00a0]+/g, ' ').replace(/ *\n */g, '\n').trim();
}

function paragraphs(nodes: XmlNode[], chapterId: string): Paragraph[] {
  const result: Paragraph[] = [];
  let buffer = '';
  const emit = (kind: Paragraph['kind'] = 'paragraph') => {
    const text = clean(buffer);
    if (text) result.push({ id: `${chapterId}-p${result.length}`, kind, text });
    buffer = '';
  };
  const blocks = new Set(['p', 'div', 'section', 'article', 'li', 'blockquote', 'pre', 'tr', 'ul', 'ol']);
  const walk = (items: XmlNode[]) => {
    for (const node of items) {
      if (typeof node['#text'] === 'string') { buffer += node['#text'].replace(/\s+/g, ' '); continue; }
      for (const [tag, value] of Object.entries(node)) {
        if (!Array.isArray(value) || ['head', 'script', 'style', 'svg'].includes(tag)) continue;
        if (/^h[1-6]$/.test(tag)) { emit(); buffer = plain(value); emit('heading'); }
        else if (tag === 'br') buffer += '\n';
        else if (tag === 'pre') { emit(); buffer = plain(value); emit(); }
        else if (blocks.has(tag)) { emit(); walk(value); emit(); }
        else { if (tag === 'td' || tag === 'th') buffer += ' '; walk(value); }
      }
    }
  };
  walk(nodes);
  emit();
  return result;
}

function resolvePath(base: string, href: string) {
  const reference = href.split(/[?#]/)[0];
  let decoded: string;
  try { decoded = decodeURIComponent(reference); } catch { throw new Error('EPUB 内文件路径编码无效。'); }
  if (!decoded || decoded.startsWith('/') || /[\\\u0000]/.test(decoded) || /^[a-z][\w+.-]*:/i.test(decoded)) throw new Error('EPUB 含有无效或远程章节路径。');
  const parts = base.split('/').slice(0, -1);
  for (const part of decoded.split('/')) {
    if (part === '..') { if (!parts.length) throw new Error('章节路径超出 EPUB 范围。'); parts.pop(); }
    else if (part && part !== '.') parts.push(part);
  }
  return parts.join('/');
}

export async function parseEpub(bytes: Uint8Array, fallbackTitle = '未命名图书', onProgress?: (message: string) => void): Promise<ParsedBook> {
  checkArchive(bytes);
  let zip: JSZip;
  try { zip = await JSZip.loadAsync(bytes); } catch { throw new Error('EPUB 压缩包损坏或加密，无法打开。'); }
  const read = async (path: string) => {
    const entry = zip.file(path);
    if (!entry) throw new Error(`EPUB 缺少文件：${path}`);
    const text = await entry.async('string');
    if (text.length > 2 * 1024 * 1024) throw new Error(`${path} 文本超过 200 万字符，当前版本无法导入。`);
    return text;
  };
  if ((await read('mimetype')).trim() !== 'application/epub+zip') throw new Error('文件不是 EPUB 格式。');
  const container = xml(await read('META-INF/container.xml'), 'container.xml');
  const roots = find(container, 'rootfile');
  const root = roots.find(node => attr(node, 'media-type') === 'application/oebps-package+xml') ?? roots[0];
  if (!root) throw new Error('EPUB 未声明图书内容文件。');
  const opfPath = resolvePath('', attr(root, 'full-path'));
  const opf = xml(await read(opfPath), opfPath);
  const pkg = find(opf, 'package')[0];
  if (!pkg || !/^[23](\.|$)/.test(attr(pkg, 'version'))) throw new Error('仅支持 EPUB 2 和 EPUB 3。');
  const metadata = find(children(pkg, 'package'), 'metadata')[0];
  const metaNodes = metadata ? children(metadata, 'metadata') : [];
  const meta = (name: string) => find(metaNodes, name).map(node => clean(plain(children(node, name)))).filter(Boolean).join('、');
  if (find(metaNodes, 'meta').some(node => attr(node, 'property') === 'rendition:layout' && clean(plain(children(node, 'meta'))) === 'pre-paginated')) {
    throw new Error('当前版本暂不支持固定版式 EPUB，请导入文字重排版图书。');
  }
  const items = new Map(find(opf, 'item').map(node => [attr(node, 'id'), node]));
  const refs = find(opf, 'itemref').filter(node => attr(node, 'linear') !== 'no');
  if (!refs.length) throw new Error('EPUB 没有有效的阅读顺序。');
  const encryption = zip.file('META-INF/encryption.xml');
  const encryptedPaths = encryption ? find(xml(await read('META-INF/encryption.xml'), 'encryption.xml'), 'CipherReference')
    .map(node => resolvePath('', attr(node, 'URI'))) : [];
  const chapters: Chapter[] = [];
  let textLength = 0;
  for (let index = 0; index < refs.length; index++) {
    onProgress?.(`正在解析章节 ${index + 1}/${refs.length}`);
    const item = items.get(attr(refs[index], 'idref'));
    if (!item) throw new Error('EPUB 阅读顺序引用了不存在的章节。');
    if (!['application/xhtml+xml', 'text/html'].includes(attr(item, 'media-type'))) throw new Error('正文中存在不支持的章节格式。');
    const path = resolvePath(opfPath, attr(item, 'href'));
    if (encryptedPaths.includes(path)) throw new Error('EPUB 正文已加密，当前版本仅支持无 DRM 的图书。');
    const doc = xml(await read(path), path);
    const body = find(doc, 'body')[0];
    if (!body) throw new Error(`${path} 缺少正文 body。`);
    const id = `chapter-${index}`;
    const content = paragraphs(children(body, 'body'), id);
    textLength += content.reduce((total, paragraph) => total + paragraph.text.length, 0);
    if (textLength > 4 * 1024 * 1024) throw new Error('全书文字超过 400 万字符，当前版本无法导入。');
    if (content.length) chapters.push({
      id, path, paragraphs: content,
      title: content.find(p => p.kind === 'heading')?.text ?? (clean(plain(children(find(doc, 'title')[0] ?? {}, 'title'))) || `第 ${index + 1} 章`),
    });
    await new Promise<void>(resolve => setTimeout(resolve, 0));
  }
  if (!chapters.length) throw new Error('这本 EPUB 未提取到可阅读文字。');
  return { title: meta('title') || fallbackTitle, author: meta('creator') || '未知作者', language: meta('language') || '未标注', chapters };
}
