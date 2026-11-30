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
