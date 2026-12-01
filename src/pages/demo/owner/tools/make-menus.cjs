// Renders the 15 fictional menus in menus.cjs as "phone photos" of paper menus:
// the menu is laid out in HTML (its own fonts and layout), tilted in 3D on a table, lit unevenly,
// softened and saved as JPEG to public/demo-assets/owner/menus/<id>.jpg. Nothing here calls a model.
//
//   PLAYWRIGHT_PATH=<folder with playwright> node src/pages/demo/owner/tools/make-menus.cjs [id ...]
const fs = require('fs');
const path = require('path');
const { menus } = require('./menus.cjs');

const ROOT = path.resolve(__dirname, '../../../../..');
const OUT = path.join(ROOT, 'public/demo-assets/owner/menus');

function loadPlaywright() {
  for (const t of [process.env.PLAYWRIGHT_PATH, 'playwright'].filter(Boolean)) {
    try {
      return require(t.endsWith('playwright') ? t : path.join(t, 'node_modules/playwright'));
    } catch {
      /* next */
    }
  }
  throw new Error('playwright not found: set PLAYWRIGHT_PATH');
}

const esc = s =>
  String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

function fmt(value, style) {
  if (value == null) return 'MP';
  const cents = Math.round(value * 100) % 100 !== 0;
  switch (style) {
    case 'cents':
      return value.toFixed(2);
    case 'dollars':
      return `$${value.toFixed(2)}`;
    case 'dollarsRound':
      return cents ? `$${value.toFixed(2)}` : `$${value}`;
    case 'one':
      return cents ? String(Math.round(value * 10) / 10) : String(value);
    default:
      return cents ? value.toFixed(2) : String(value);
  }
}

const BG = {
  wood: 'repeating-linear-gradient(92deg, #6b4a2f 0 18px, #74513a 18px 31px, #5e4029 31px 52px), #6b4a2f',
  brick: 'linear-gradient(#3b2a24, #2b1f1b)',
  steel: 'linear-gradient(135deg, #9aa3a8, #6f787d 60%, #868f94)',
  formica: 'radial-gradient(circle at 30% 30%, #e9e4d8, #c9c2b2)',
  linen: 'repeating-linear-gradient(0deg, #ddd6c8 0 2px, #e6e0d3 2px 4px)',
  none: '#ffffff',
};

function itemLine(menu, item) {
  const code = item.code ? `<span class="code">${esc(item.code)}.</span> ` : '';
  // sizes not already spelled out in the description print as "16 / 22"
  const extra = (item.options || []).filter(o => !/^add\b/i.test(o.name) && !String(item.desc || '').includes(String(o.price)));
  const price = [item.price, ...extra.map(o => o.price)].map(v => fmt(v, menu.fmt)).join(' / ');
  return { code, name: esc(item.name), desc: esc(item.desc || ''), price: esc(price), smudge: item.smudge ? ` smudge-${item.smudge}` : '' };
}

function sectionHtml(menu, section) {
  const head = `<h2>${esc(section.name)}</h2>${section.note ? `<p class="note">${esc(section.note)}</p>` : ''}`;
  if (menu.layout === 'sizes') {
    const sizes = menu.sizes;
    const hasSizes = section.items.some(i => i.options?.length);
    const rows = section.items
      .map(item => {
        const l = itemLine(menu, item);
        const prices = hasSizes
          ? [item.price, ...(item.options || []).map(o => o.price)]
          : [item.price];
        const cells = hasSizes
          ? sizes.map((_, i) => `<td class="p">${prices[i] != null ? esc(fmt(prices[i], menu.fmt)) : '–'}</td>`).join('')
          : `<td class="p" colspan="${sizes.length}">${l.price}</td>`;
        return `<tr><td class="n">${l.name}${l.desc ? `<div class="d">${l.desc}</div>` : ''}</td>${cells}</tr>`;
      })
      .join('');
    const header = hasSizes ? `<tr><th></th>${sizes.map(s => `<th>${esc(s)}</th>`).join('')}</tr>` : '';
    return `<section>${head}<table>${header}${rows}</table></section>`;
  }
  const items = section.items
    .map(item => {
      const l = itemLine(menu, item);
      switch (menu.layout) {
        case 'twocol':
        case 'chalk':
          return `<div class="it"><div class="row"><span class="nm">${l.code}${l.name}</span><span class="dots"></span><span class="pr${l.smudge}">${l.price}</span></div>${l.desc ? `<div class="d">${l.desc}</div>` : ''}</div>`;
        case 'pricecol':
          return `<div class="it pc"><div><span class="nm">${l.code}${l.name}</span>${l.desc ? `<span class="d"> ${l.desc}</span>` : ''}</div><span class="pr${l.smudge}">${l.price}</span></div>`;
        case 'grid':
          return `<div class="it"><span class="nm">${l.name}</span> <span class="pr${l.smudge}">${l.price}</span>${l.desc ? `<div class="d">${l.desc}</div>` : ''}</div>`;
        case 'below':
          return `<div class="it"><div class="nm">${l.name}</div>${l.desc ? `<div class="d">${l.desc}</div>` : ''}<div class="pr${l.smudge}">${l.price}</div></div>`;
        default:
          return `<div class="it"><div class="row"><span class="nm">${l.name}</span><span class="pr${l.smudge}">${l.price}</span></div>${l.desc ? `<div class="d">${l.desc}</div>` : ''}</div>`;
      }
    })
    .join('');
  return `<section>${head}${items}</section>`;
}

function menuHtml(menu) {
  const fonts = [...new Set([menu.font.head, menu.font.body])]
    .map(f => `family=${encodeURIComponent(f).replace(/%20/g, '+')}:wght@400;600;700`)
    .join('&');
  const p = menu.photo;
  const flat = p.bg === 'none';
  const columns = ['twocol', 'grid'].includes(menu.layout) || menu.twoColumns;
  const dark = ['chalk'].includes(menu.layout) || menu.paper.startsWith('#1');
  const sections = menu.sections.map(s => sectionHtml(menu, s)).join('');
  return `<!doctype html><html><head><meta charset="utf-8">
<link href="https://fonts.googleapis.com/css2?${fonts}&display=block" rel="stylesheet">
<style>
  * { box-sizing: border-box; margin: 0; }
  html, body { width: ${flat ? 900 : 1200}px; }
  body { background: ${BG[p.bg]}; padding: ${flat ? 0 : 90}px ${flat ? 0 : 120}px; overflow: hidden; }
  .stage { perspective: 1500px; }
  .menu {
    width: 900px; padding: 56px 64px 64px; background: ${menu.paper}; color: ${menu.ink};
    font-family: '${menu.font.body}', serif; font-size: ${menu.id === 'koen' ? 17 : 21}px; line-height: 1.32;
    transform: rotateX(${p.rotX}deg) rotateZ(${p.rotZ}deg); transform-origin: 50% 60%;
    box-shadow: ${flat ? 'none' : '0 30px 60px rgba(0,0,0,.45), 0 4px 10px rgba(0,0,0,.3)'};
    position: relative; overflow: hidden;
    ${menu.layout === 'chalk' ? 'background: radial-gradient(ellipse at 40% 30%, #2c3431, #161b19 75%); border: 18px solid #6b4a2f;' : ''}
  }
  header { text-align: center; margin-bottom: 30px; }
  h1 { font-family: '${menu.font.head}', serif; font-size: 54px; line-height: 1.05; color: ${menu.accent}; font-weight: 700; }
  header p { font-size: 18px; letter-spacing: .14em; text-transform: uppercase; margin-top: 8px; opacity: .75; }
  .body { ${columns ? 'columns: 2; column-gap: 26px;' : ''} ${menu.layout === 'classic' ? 'max-width: 640px; margin: 0 auto;' : ''} }
  section { break-inside: avoid; margin-bottom: 24px; }
  h2 { font-family: '${menu.font.head}', serif; font-size: 29px; color: ${menu.accent}; margin-bottom: 8px;
       ${menu.layout === 'classic' ? 'text-align:center; letter-spacing:.08em; text-transform:uppercase; font-size:24px;' : ''}
       ${menu.layout === 'pricecol' ? 'border-bottom: 1px solid currentColor; padding-bottom: 4px;' : ''} }
  .note { font-style: italic; font-size: .85em; margin: -4px 0 8px; opacity: .85; ${menu.layout === 'classic' ? 'text-align:center;' : ''} }
  .it { margin: 0 0 10px; }
  .row { display: flex; align-items: baseline; gap: 8px; }
  .nm { font-weight: 600; }
  .code { color: ${menu.accent}; font-weight: 700; }
  .d { font-size: .82em; opacity: .8; ${menu.layout === 'classic' ? 'font-style: italic;' : ''} }
  .pr { font-weight: 600; white-space: nowrap; ${menu.layout === 'classic' ? 'margin-left: auto;' : ''} }
  .dots { flex: 1; border-bottom: 2px dotted currentColor; opacity: .55; transform: translateY(-5px); min-width: 12px; }
  .pc { display: flex; justify-content: space-between; align-items: baseline; gap: 40px; }
  .pc .d { opacity: .7; }
  .pc .pr { min-width: 70px; text-align: right; }
  .below .pr, .it > .pr { margin-top: 2px; }
  ${menu.layout === 'below' ? `.it > .pr { color: ${menu.accent}; }` : ''}
  ${menu.layout === 'grid' ? `.it .pr { color: ${menu.accent}; margin-left: 6px; } section { border: 2px solid ${menu.accent}; border-radius: 14px; padding: 14px 16px; }` : ''}
  table { width: 100%; border-collapse: collapse; }
  th { font-size: .8em; text-align: right; padding: 2px 6px; opacity: .8; }
  td { padding: 5px 6px; vertical-align: top; }
  td.n { font-weight: 600; }
  td.n .d { font-weight: 400; }
  td.p { text-align: right; white-space: nowrap; width: 82px; }
  .smudge-stain, .smudge-glare, .smudge-fold { position: relative; }
  .smudge-stain::after { content: ''; position: absolute; left: 0.1em; top: -0.55em; width: 1.9em; height: 1.9em; border-radius: 50%;
    background: radial-gradient(circle, rgba(126,74,28,.62) 0 40%, rgba(105,58,18,.85) 47%, rgba(126,74,28,.35) 56%, rgba(126,74,28,0) 66%); }
  .smudge-glare::after { content: ''; position: absolute; left: -0.6em; top: -0.5em; width: 3.4em; height: 1.9em; border-radius: 50%;
    background: radial-gradient(ellipse, rgba(255,255,255,.97) 0 38%, rgba(255,255,255,.75) 55%, rgba(255,255,255,0) 72%); }
  .smudge-fold::after { content: ''; position: absolute; left: -3em; right: -1em; top: 0.35em; height: 0.5em;
    background: linear-gradient(180deg, rgba(0,0,0,0), rgba(0,0,0,.55) 45%, rgba(255,255,255,.6) 60%, rgba(0,0,0,0)); }
  .light { position: absolute; inset: 0; pointer-events: none;
    background:
      radial-gradient(ellipse at 72% 18%, rgba(255,255,255,${p.glare}) 0, rgba(255,255,255,0) 30%),
      linear-gradient(115deg, rgba(0,0,0,0) 40%, rgba(0,0,0,${dark ? 0.12 : 0.1}) 100%)
      ${p.shade ? `, linear-gradient(100deg, rgba(0,0,0,0) 0 52%, rgba(20,10,0,${p.shade}) 56% 100%)` : ''}; }
</style></head><body><div class="stage"><div class="menu">
<header><h1>${esc(menu.restaurant)}</h1><p>${esc(menu.tagline)}</p></header>
<div class="body">${sections}</div>
<div class="light"></div>
</div></div></body></html>`;
}

async function main() {
  const only = process.argv.slice(2);
  const { chromium } = loadPlaywright();
  const browser = await chromium.launch({ channel: 'chrome' });
  fs.mkdirSync(OUT, { recursive: true });
  const meta = {};
  for (const menu of menus) {
    if (only.length && !only.includes(menu.id)) continue;
    const page = await browser.newPage({ viewport: { width: 1200, height: 800 }, deviceScaleFactor: 1 });
    await page.setContent(menuHtml(menu), { waitUntil: 'networkidle' });
    await page.evaluate(() => document.fonts.ready);
    const flat = menu.photo.bg === 'none';
    const height = await page.evaluate(
      f => Math.ceil(document.querySelector('.menu').getBoundingClientRect().height + (f ? 0 : 180)),
      flat
    );
    await page.setViewportSize({ width: flat ? 900 : 1200, height });
    const scale = menu.photo.width / (flat ? 900 : 1200);
    // re-render at the output width with the photo blur applied to the whole frame
    await page.addStyleTag({ content: `body { filter: blur(${menu.photo.blur}px) saturate(1.05); }` });
    const buf = await page.screenshot({ type: 'png', fullPage: false });
    await page.close();
    // scale with a second page so the JPEG has the planned width
    const out = path.join(OUT, `${menu.id}.jpg`);
    const p2 = await browser.newPage({
      viewport: { width: Math.round((flat ? 900 : 1200) * scale), height: Math.round(height * scale) },
    });
    await p2.setContent(
      `<style>*{margin:0}body{overflow:hidden}</style><img src="data:image/png;base64,${buf.toString('base64')}" style="width:100%;display:block">`
    );
    await p2.screenshot({ path: out, type: 'jpeg', quality: 80 });
    await p2.close();
    meta[menu.id] = { width: Math.round((flat ? 900 : 1200) * scale), height: Math.round(height * scale) };
    console.log(menu.id, meta[menu.id], `${Math.round(fs.statSync(out).size / 1024)} KB`);
  }
  await browser.close();
  const metaFile = path.join(__dirname, 'images.json');
  const prev = fs.existsSync(metaFile) ? JSON.parse(fs.readFileSync(metaFile, 'utf8')) : {};
  fs.writeFileSync(metaFile, `${JSON.stringify({ ...prev, ...meta }, null, 2)}\n`);
}

main().catch(error => {
  console.error(error);
  process.exit(1);
});
