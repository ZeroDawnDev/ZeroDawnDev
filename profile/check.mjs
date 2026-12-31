import { readdir, readFile } from 'node:fs/promises';
import { XMLValidator } from 'fast-xml-parser';
import sharp from 'sharp';
const files = (await readdir('profile/cards')).filter(f => f.endsWith('.svg'));
for (const f of files) {
  const svg = await readFile('profile/cards/' + f);
  const ok = XMLValidator.validate(svg.toString());
  if (ok !== true) throw new Error(f + ': ' + ok.err.msg);
  await sharp(svg).png().toBuffer();
}
console.log(`${files.length} SVG files are valid.`);
