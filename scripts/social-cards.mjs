// Draws the link-preview cards from the site's own font, artwork and copy.
// Run on M2 after changing a project's title, description or image: node scripts/social-cards.mjs
import { chromium } from '@playwright/test';
import { mkdir, readFile } from 'node:fs/promises';
import { packEnclose, packSiblings } from 'd3';
import { transformWithEsbuild } from 'vite';

// projects.ts is plain data, so strip its types and import it directly.
const source = 'src/lib/projects.ts';
const { code } = await transformWithEsbuild(await readFile(source, 'utf8'), source, { sourcemap: false });
const { projects } = await import('data:text/javascript,' + encodeURIComponent(code));

const asset = async (path, type) =>
	`data:${type};base64,${(await readFile('static' + path)).toString('base64')}`;
const mime = { png: 'image/png', jpg: 'image/jpeg', webp: 'image/webp', svg: 'image/svg+xml' };
const image = (path) => asset(path, mime[path.split('.').pop()]);
const escape = (text) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const font = await asset('/assets/fonts/open-sans-latin.woff2', 'font/woff2');

const base = `
	@font-face { font-family: 'Open Sans'; font-weight: 400 800; src: url(${font}) format('woff2'); }
	* { box-sizing: border-box; margin: 0; }
	body { width: 1200px; height: 630px; position: relative; overflow: hidden; background: #fff; color: #171717;
		font-family: 'Open Sans'; -webkit-font-smoothing: antialiased; }
	.name { font-weight: 800; background: linear-gradient(30deg, #171717 20%, #666 130%); -webkit-background-clip: text; -webkit-text-fill-color: transparent; }
	.muted { color: #666; }
	.site { position: absolute; left: 88px; bottom: 68px; font-size: 26px; color: #666; }
`;

// [icon, radius, share of the circle the icon fills], packed into one cluster beside the name.
const bubbles = [
	['kubernets', 100, 0.7], ['ray', 100, 0.6], ['go', 100, 0.7], ['aws', 78, 0.6], ['react', 70, 0.7],
	['pytorch', 60, 0.6], ['python', 60, 0.7], ['docker', 50, 0.7], ['istio', 40, 0.7],
	['argocd', 40, 0.7], ['prometheus', 40, 0.7], ['svelte', 40, 0.7]
].map(([icon, radius, fill]) => ({ icon, radius, fill, r: radius + 4 }));
packSiblings(bubbles);
const cluster = packEnclose(bubbles);
const fit = Math.min(1, 290 / cluster.r);

const home = `<style>${base}
	.hi { position: absolute; left: 88px; top: 132px; font-size: 34px; }
	.name { position: absolute; left: 84px; top: 172px; font-size: 92px; line-height: 1.2; }
	.line { position: absolute; left: 88px; top: 300px; font-size: 34px; line-height: 1.32; }
	.bubble { position: absolute; border-radius: 50%; display: grid; place-items: center; background: radial-gradient(circle at 35% 20%, #252528, #1d1d1f 85%); }
	.bubble img { object-fit: contain; }
</style>
<p class="hi muted">Hi, I'm</p><h1 class="name">Steve Han.</h1>
<p class="line"><span class="muted">I build</span> AI infrastructure<br><span class="muted">for</span> agents<span class="muted">,</span> distributed training<span class="muted">,<br>and</span> production inference<span class="muted">.</span></p>
${(await Promise.all(bubbles.map(async ({ icon, radius, fill, x, y }) => {
	const r = radius * fit;
	const left = 892 + (x - cluster.x) * fit - r;
	const top = 315 + (y - cluster.y) * fit - r;
	const size = 2 * r * fill;
	return `<div class="bubble" style="left:${left}px;top:${top}px;width:${2 * r}px;height:${2 * r}px"><img src="${await image(`/assets/icons/${icon}.svg`)}" style="width:${size}px;height:${size}px"></div>`;
}))).join('')}
<p class="site">hansteve.com</p>`;

const card = async (project) => `<style>${base}
	.copy { position: absolute; left: 88px; top: 0; bottom: 112px; width: 590px; display: flex; flex-direction: column; justify-content: center; }
	h1 { font-size: ${project.title.length > 16 ? 58 : 72}px; line-height: 1.12; font-weight: 800; letter-spacing: -.01em; }
	.copy p { margin-top: 22px; font-size: ${project.description.length > 150 ? 26 : 30}px; line-height: 1.42; }
	.tile { position: absolute; right: 88px; top: 115px; width: 400px; height: 400px; border-radius: 66px; overflow: hidden; background: #f4f4f5; }
	.tile img { width: 100%; height: 100%; object-fit: cover; ${project.slug === 'self-steering-scooter' ? 'padding: 32px;' : ''} }
	.site b { color: #171717; font-weight: 700; }
</style>
<div class="copy"><h1>${escape(project.title)}</h1><p class="muted">${escape(project.description)}</p></div>
<div class="tile"><img class="${project.slug}" src="${await image(project.image)}"></div>
<p class="site"><b>Steve Han</b> · hansteve.com</p>`;

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
const draw = async (html, options) => {
	await page.setContent(html);
	await page.evaluate(async () => {
		await document.fonts.ready;
		await Promise.all([...document.images].map((img) => img.decode()));
	});
	await page.screenshot(options);
};
await mkdir('static/assets/social', { recursive: true });
await draw(home, { path: 'static/assets/social.png' });
for (const project of projects)
	await draw(await card(project), { path: `static/assets/social/${project.slug}.jpg`, type: 'jpeg', quality: 90 });
await browser.close();
