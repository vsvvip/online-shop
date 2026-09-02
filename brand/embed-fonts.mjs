import fs from 'fs';
const css = fs.readFileSync('fonts.css','utf8');
const urls = [...new Set([...css.matchAll(/url\((https:\/\/fonts\.gstatic\.com\/[^)]+\.woff2)\)/g)].map(m=>m[1]))];
console.log('уникальных woff2:', urls.length);
let out = css;
for (const u of urls){
  const r = await fetch(u);
  const buf = Buffer.from(await r.arrayBuffer());
  const b64 = buf.toString('base64');
  out = out.split(u).join('data:font/woff2;base64,'+b64);
  console.log('вшит', (buf.length/1024|0)+'KB', u.split('/').pop());
}
fs.writeFileSync('fonts-embed.css', out);
console.log('готово: fonts-embed.css', (out.length/1024|0)+'KB');
