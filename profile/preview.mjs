import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://x').pathname;
    if (url === '/') {
      const md = await readFile('README.md', 'utf8');
      const column = (mode, bg) => `<div style="width:846px;background:${bg};padding:16px">` +
        md.replace(/<source[^>]*>/g, '').replace(/-light\.svg/g, `-${mode}.svg`) + '</div>';
      res.setHeader('content-type', 'text/html; charset=utf-8');
      return res.end(`<body style="margin:0;display:flex;gap:16px;align-items:flex-start">${column('light', '#fff')}${column('dark', '#0d1117')}`);
    }
    if (!/^\/profile\/cards\/[\w-]+\.svg$/.test(url)) throw 0;
    res.setHeader('content-type', 'image/svg+xml');
    res.end(await readFile('.' + url));
  } catch { res.statusCode = 404; res.end('Not found'); }
}).listen(4173, '127.0.0.1', () => console.log('Preview: http://localhost:4173'));
