import JSZip from 'jszip';
import type { BookSummary, Chapter, Paragraph } from '../types/book';
import { needsTranslation, TRANSLATION_ENGINE } from '../translation/text';
import { GOOGLE_BADGE_BASE64 } from './google-badge';

const declaration = '<?xml version="1.0" encoding="UTF-8"?>';
export function escapeXml(value: string) {
  return Array.from(value).filter(character => {
    const code = character.codePointAt(0)!;
    return code === 9 || code === 10 || code === 13 || (code >= 32 && (code < 0xd800 || code > 0xdfff) && code !== 0xfffe && code !== 0xffff);
  }).join('').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');
}
const textHtml = (value: string) => escapeXml(value).replace(/\r\n?|\n/g, '<br/>');
function titleParagraph(chapter: Chapter): Paragraph {
  const first = chapter.paragraphs[0];
  return first?.kind === 'heading' && first.text === chapter.title ? first : { id: `title:${chapter.id}`, kind: 'heading', text: chapter.title, translation: chapter.titleTranslation, translationEngine: chapter.titleTranslationEngine };
}
export function validateExportChapter(chapter: Chapter, index: number) {
  if ([titleParagraph(chapter), ...chapter.paragraphs].some(paragraph => needsTranslation(paragraph.text) && !paragraph.translation?.trim())) {
    throw new Error(`第 ${index + 1} 章尚未完成翻译，请先翻译全书。`);
  }
}
export function exportFilename(title: string, timestamp: number) {
  const name = Array.from(title.replace(/[\\/:*?"<>|\u0000-\u001f]/g, '_').trim()).slice(0, 80).join('') || '图书';
  return `${name}（双语版）-${timestamp}.epub`;
}
export async function createBilingualEpub(book: BookSummary, chapters: Chapter[], now = new Date()): Promise<Uint8Array> {
  if (!chapters.length || chapters.length !== book.chapterCount) throw new Error('本地章节不完整，无法导出。');
  chapters.forEach(validateExportChapter);
  if (!chapters.some(chapter => [titleParagraph(chapter), ...chapter.paragraphs].some(paragraph => paragraph.translation?.trim()))) throw new Error('尚无可导出的译文，请先翻译全书。');
  const zip = new JSZip();
  const add = (path: string, value: string) => zip.file(path, value, { createFolders: false });
  zip.file('mimetype', 'application/epub+zip', { compression: 'STORE' });
  add('META-INF/container.xml', `${declaration}<container xmlns="urn:oasis:names:tc:opendocument:xmlns:container" version="1.0"><rootfiles><rootfile full-path="OEBPS/package.opf" media-type="application/oebps-package+xml"/></rootfiles></container>`);
  const title = `${book.title}（双语版）`;
  const identifier = `urn:bilingual-reader:${book.id}:${now.getTime()}`;
  const language = /^[a-z]{2,3}(?:-[a-z0-9]{2,8})*$/i.test(book.language) ? book.language : 'en';
  const document = (name: string, body: string, stylesheet: string) => `${declaration}<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" xml:lang="${escapeXml(language)}" lang="${escapeXml(language)}"><head><title>${escapeXml(name)}</title><link rel="stylesheet" type="text/css" href="${stylesheet}"/></head><body>${body}</body></html>`;
  let usesGoogle = false;
  const translated = (paragraph: Paragraph) => {
    if (!paragraph.translation?.trim()) return '';
    let credit = '';
    if (paragraph.translationEngine === TRANSLATION_ENGINE) {
      usesGoogle = true;
      credit = '<a class="google-credit" href="https://translate.google.com/"><img src="../images/google-translate.png" alt="Google Translate" width="176" height="16"/></a>';
    }
    return `<div class="translation" xml:lang="zh-Hans" lang="zh-Hans"><p>${textHtml(paragraph.translation)}</p>${credit}</div>`;
  };
  const entries = chapters.map((chapter, index) => {
    const heading = titleParagraph(chapter);
    const paragraphs = chapter.paragraphs[0] === heading ? chapter.paragraphs.slice(1) : chapter.paragraphs;
    const body = `<header><h1>${textHtml(chapter.title)}</h1>${translated(heading)}</header>` + paragraphs.map((paragraph, i) => {
      const tag = paragraph.kind === 'heading' ? 'h2' : 'p';
      return `<section class="pair${paragraph.kind === 'heading' ? ' heading' : ''}" id="p-${i + 1}"><${tag} class="original">${textHtml(paragraph.text)}</${tag}>${translated(paragraph)}</section>`;
    }).join('');
    const path = `Text/chapter-${index + 1}.xhtml`;
    add(`OEBPS/${path}`, document(chapter.title, body, '../styles.css'));
    return { id: `chapter-${index + 1}`, path, label: chapter.title };
  });
  if (usesGoogle) zip.file('OEBPS/images/google-translate.png', GOOGLE_BADGE_BASE64, { base64: true, createFolders: false });
  add('OEBPS/styles.css', 'body{font-family:serif;line-height:1.7;margin:5%;}h1{font-size:1.6em;}h2{font-size:1.2em;}.pair{margin:0 0 1.4em;}p{margin:0;}.translation{font-size:1em;line-height:1.7;color:#606060;margin-top:.6em;}header{margin-bottom:2em;}header .translation{font-size:1.6em;}.heading .translation{font-size:1.2em;}.google-credit{display:inline-block;background:#fff;padding:6px;margin-top:.5em;}.google-credit img{width:176px;height:16px;}@media(prefers-color-scheme:dark){.translation{color:#b8b8b8;}}');
  add('OEBPS/nav.xhtml', document('目录', `<nav epub:type="toc" id="toc"><h1>目录</h1><ol>${entries.map(entry => `<li><a href="${entry.path}">${escapeXml(entry.label)}</a></li>`).join('')}</ol></nav>`, 'styles.css'));
  add('OEBPS/toc.ncx', `${declaration}<ncx xmlns="http://www.daisy.org/z3986/2005/ncx/" version="2005-1"><head><meta name="dtb:uid" content="${escapeXml(identifier)}"/><meta name="dtb:depth" content="1"/><meta name="dtb:totalPageCount" content="0"/><meta name="dtb:maxPageNumber" content="0"/></head><docTitle><text>${escapeXml(title)}</text></docTitle><navMap>${entries.map((entry, index) => `<navPoint id="${entry.id}" playOrder="${index + 1}"><navLabel><text>${escapeXml(entry.label)}</text></navLabel><content src="${entry.path}"/></navPoint>`).join('')}</navMap></ncx>`);
  add('OEBPS/package.opf', `${declaration}<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="book-id"><metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:identifier id="book-id">${escapeXml(identifier)}</dc:identifier><dc:title>${escapeXml(title)}</dc:title><dc:creator>${escapeXml(book.author)}</dc:creator><dc:language>${escapeXml(language)}</dc:language><dc:language>zh-Hans</dc:language><meta property="dcterms:modified">${now.toISOString().replace(/\.\d{3}Z$/, 'Z')}</meta></metadata><manifest><item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/><item id="ncx" href="toc.ncx" media-type="application/x-dtbncx+xml"/><item id="css" href="styles.css" media-type="text/css"/>${usesGoogle ? '<item id="google-credit" href="images/google-translate.png" media-type="image/png"/>' : ''}${entries.map(entry => `<item id="${entry.id}" href="${entry.path}" media-type="application/xhtml+xml"/>`).join('')}</manifest><spine toc="ncx">${entries.map(entry => `<itemref idref="${entry.id}"/>`).join('')}</spine></package>`);
  return zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE', compressionOptions: { level: 6 } });
}
