import JSZip from 'jszip';

export async function makeEpub(edit = () => {}, version = '3.0') {
  const zip = new JSZip();
  zip.file('mimetype', 'application/epub+zip', { compression: 'STORE' });
  zip.file('META-INF/container.xml', `<?xml version="1.0"?><container xmlns="urn:oasis:names:tc:opendocument:xmlns:container" version="1.0"><rootfiles><rootfile full-path="OPS/package.opf" media-type="application/oebps-package+xml"/></rootfiles></container>`);
  zip.file('OPS/package.opf', `<?xml version="1.0"?><package xmlns="http://www.idpf.org/2007/opf" version="${version}" unique-identifier="book-id">
    <metadata xmlns:dc="http://purl.org/dc/elements/1.1/">
      <dc:identifier id="book-id">urn:uuid:ed548a4d-9d43-4b20-bb32-7b329408d27c</dc:identifier>
      <dc:title>Offline Reader Sample</dc:title><dc:creator>Reader Test</dc:creator><dc:language>en</dc:language>
      <meta property="dcterms:modified">2026-11-30T00:00:00Z</meta>
    </metadata>
    <manifest><item id="two" href="Text/chapter%202.xhtml" media-type="application/xhtml+xml"/>
      <item id="one" href="Text/chapter1.xhtml" media-type="application/xhtml+xml"/>
      <item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/></manifest>
    <spine><itemref idref="one"/><itemref idref="two"/><itemref idref="nav" linear="no"/></spine>
  </package>`);
  zip.file('OPS/Text/chapter1.xhtml', `<?xml version="1.0"?><html xmlns="http://www.w3.org/1999/xhtml"><head><title>First chapter</title><style>p { color: red; }</style></head><body>
    <h1>Chapter One</h1><div><p>Hello <em>world</em> &amp; friends.</p><div><p>First line.<br/>Second line.</p></div></div>
    <p>中文段落与 English。 123</p><p>A&nbsp;space &lt;here&gt; &#x1F4DA;</p>
    <script>ignore this</script><pre>line one\nline two</pre>
  </body></html>`);
  zip.file('OPS/Text/chapter 2.xhtml', `<?xml version="1.0"?><html xmlns="http://www.w3.org/1999/xhtml"><head><title>Second chapter</title></head><body><h2>Chapter Two</h2><div>A standalone div.</div><ul><li>First item</li><li>Second item</li></ul></body></html>`);
  zip.file('OPS/nav.xhtml', `<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops"><head><title>Contents</title></head><body><nav epub:type="toc"><h1>Contents</h1><ol><li><a href="Text/chapter1.xhtml">Chapter One</a></li><li><a href="Text/chapter%202.xhtml">Chapter Two</a></li></ol></nav></body></html>`);
  await edit(zip);
  return zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' });
}

export async function makeLayoutEpub() {
  return makeEpub(async zip => {
    const titles = ['Layout Chapter One', 'Layout Chapter Two', 'Layout Chapter Three'];
    let opf = await zip.file('OPS/package.opf').async('string');
    opf = opf.replace('Offline Reader Sample', 'Continuous Reading Sample')
      .replace('ed548a4d-9d43-4b20-bb32-7b329408d27c', '01bd870e-cab7-46b5-8fbc-d6d383915f29')
      .replace(/<manifest>[\s\S]*?<\/manifest>/, `<manifest>${titles.map((_, index) => `<item id="layout-${index}" href="Text/layout-${index}.xhtml" media-type="application/xhtml+xml"/>`).join('')}<item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/></manifest>`)
      .replace(/<spine>[\s\S]*?<\/spine>/, `<spine>${titles.map((_, index) => `<itemref idref="layout-${index}"/>`).join('')}</spine>`);
    zip.file('OPS/package.opf', opf);
    zip.remove('OPS/Text/chapter1.xhtml'); zip.remove('OPS/Text/chapter 2.xhtml');
    titles.forEach((title, chapterIndex) => {
      const paragraphs = Array.from({ length: 12 }, (_, index) => `<p>Chapter ${chapterIndex + 1}, paragraph ${index + 1}. Continue reading without pressing chapter arrows. Each paragraph keeps its own bookmark and reading position.</p>`).join('');
      const long = Array.from({ length: 70 }, (_, index) => `Segment ${index + 1}. This paragraph continues across page boundaries. `).join('');
      zip.file(`OPS/Text/layout-${chapterIndex}.xhtml`, `<html xmlns="http://www.w3.org/1999/xhtml"><head><title>${title}</title></head><body><h1>${title}</h1>${paragraphs}<p>${long}END OF LONG PARAGRAPH.</p><p>END OF CHAPTER ${chapterIndex + 1}.</p></body></html>`);
    });
    zip.file('OPS/nav.xhtml', `<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops"><head><title>Contents</title></head><body><nav epub:type="toc"><ol>${titles.map((title, index) => `<li><a href="Text/layout-${index}.xhtml">${title}</a></li>`).join('')}</ol></nav></body></html>`);
  });
}
