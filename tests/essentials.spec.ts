import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const jobs = ['roblox', 'amazon', 'orca', 'dive-chat'];
const projects = ['trill', 'voxcraft-vr', 'self-steering-scooter', 'project-sunrise'];

test('list pages stay light: tiles load small crops, never the originals', async ({ page }) => {
	const sizes = new Map<string, number>();
	page.on('response', async (response) => {
		if (response.request().resourceType() !== 'image') return;
		sizes.set(new URL(response.url()).pathname, (await response.body().catch(() => Buffer.alloc(0))).length);
	});
	for (const path of ['/', '/projects/', '/cv/']) {
		sizes.clear();
		await page.goto(path);
		await page.locator('footer').last().scrollIntoViewIfNeeded();
		await expect
			.poll(() => page.locator('main img').evaluateAll((all) => all.every((img) => (img as HTMLImageElement).naturalWidth > 0)))
			.toBe(true);
		await page.waitForLoadState('networkidle');
		const total = [...sizes.values()].reduce((sum, size) => sum + size, 0);
		// Covers fetched ahead for the project sheets count too.
		expect(total, `${path} images: ${JSON.stringify([...sizes])}`).toBeLessThan(400_000);
		expect([...sizes.keys()].filter((url) => /\/assets\/projects\/[^/]+\.png$/.test(url)), path).toEqual([]);
	}
});

test('every experience page is accessible and fits a small phone in both themes', async ({ page }) => {
	for (const colorScheme of ['light', 'dark'] as const) {
		await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
		for (const slug of jobs) {
			await page.setViewportSize({ width: 320, height: 700 });
			await page.goto(`/experience/${slug}/`);
			expect(await page.locator('.sheet-scroll').evaluate((el) => el.scrollWidth <= el.clientWidth), slug).toBe(true);
			const audit = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze();
			expect(audit.violations.map((v) => v.id), `${slug} ${colorScheme}`).toEqual([]);
		}
	}
});

test('each page shares its own 1200 by 630 card, and home describes Steve to search engines', async ({ page, request }) => {
	const card = () => page.locator('meta[property="og:image"]').getAttribute('content');
	for (const [path, image] of [
		['/', '/assets/social.png'],
		...projects.map((slug) => [`/projects/${slug}/`, `/assets/social/${slug}.jpg`])
	]) {
		await page.goto(path);
		expect(await card()).toMatch(new RegExp(image.replace('.', '\\.') + '$'));
		expect((await request.get(image)).status(), image).toBe(200);
		const size = await page.evaluate(async (src) => {
			const img = new Image();
			img.src = src;
			await img.decode();
			return [img.naturalWidth, img.naturalHeight];
		}, image);
		expect(size, image).toEqual([1200, 630]);
	}
	await page.goto('/');
	const person = JSON.parse((await page.locator('script[type="application/ld+json"]').textContent())!);
	expect(person).toMatchObject({ '@type': 'Person', name: 'Steve Han', worksFor: { name: 'Roblox' } });
});

test('browser chrome follows the lamp cord and remembers it', async ({ page }) => {
	await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'reduce' });
	await page.goto('/');
	const active = () =>
		page.locator('meta[name="theme-color"]').evaluateAll((all) =>
			(all as HTMLMetaElement[]).filter((meta) => matchMedia(meta.media).matches).map((meta) => meta.content)
		);
	expect(await active()).toEqual(['#ffffff']);
	await page.getByRole('button', { name: 'Switch to dark mode' }).click();
	expect(await active()).toEqual(['#18181b']);
	await page.reload();
	expect(await active()).toEqual(['#18181b']);
});

test('the CV prints dark on white without controls, even from dark mode', async ({ page }) => {
	await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' });
	await page.goto('/cv/');
	await page.emulateMedia({ media: 'print', colorScheme: 'dark' });
	await expect(page.locator('body')).toHaveCSS('color', 'rgb(23, 23, 23)');
	await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(255, 255, 255)');
	await expect(page.locator('.header-controls')).toBeHidden();
	await expect(page.getByRole('link', { name: 'Download resume' })).toBeHidden();
	// An open sheet flows across pages instead of printing one clipped screen.
	await page.emulateMedia({ media: 'screen' });
	await page.goto('/projects/trill/');
	await page.emulateMedia({ media: 'print' });
	expect(await page.locator('.sheet-scroll').evaluate((el) => el.clientHeight >= el.scrollHeight)).toBe(true);
});

test('visitors without JavaScript get the tools as a list, not a blank space', async ({ browser }) => {
	const context = await browser.newContext({
		javaScriptEnabled: false,
		baseURL: process.env.PREVIEW_URL || 'http://127.0.0.1:4178'
	});
	const page = await context.newPage();
	await page.goto('/');
	await expect(page.locator('.tool-list li')).toHaveCount(23);
	await expect(page.locator('.bubble-chart-container')).toBeHidden();
	await context.close();
});

test('scooter demo: falls without steering, answers the keys, and it recovers from a nudge', async ({ page }) => {
	const errors: string[] = [];
	page.on('pageerror', (error) => errors.push(error.message));
	await page.goto('/projects/self-steering-scooter/');
	const bars = page.getByRole('slider', { name: 'Handlebars' });
	await bars.scrollIntoViewIfNeeded();
	await page.getByRole('button', { name: 'Steer it yourself' }).click();
	await expect(bars).toBeFocused();
	await page.keyboard.down('ArrowRight');
	await expect(bars).toHaveAttribute('aria-valuetext', /degrees right/);
	await page.keyboard.up('ArrowRight');
	await expect(page.locator('.balance').getByRole('status')).toContainText(/You kept it up for \d+\.\d seconds/, {
		timeout: 15000
	});
	await page.getByRole('button', { name: 'Watch it balance' }).click();
	await page.waitForTimeout(1500);
	await page.getByRole('button', { name: 'Nudge it' }).click();
	await page.waitForTimeout(5000);
	await expect(page.getByRole('button', { name: 'Nudge it' })).toBeVisible();
	await expect(page.locator('.balance').getByRole('status')).toBeEmpty();
	// The ride waits while it is out of view.
	await page.locator('.sheet-scroll').evaluate((el) => { el.scrollTop = 0; });
	const clock = page.locator('.balance .clock');
	await page.waitForTimeout(200);
	const paused = await clock.innerText();
	await page.waitForTimeout(700);
	expect(await clock.innerText()).toBe(paused);
	await page.keyboard.press('Escape');
	await expect(page.getByRole('dialog')).toHaveCount(0);
	expect(errors).toEqual([]);
});

test('pages and project covers are fetched before they are opened', async ({ browser }) => {
	const context = await browser.newContext({
		viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, reducedMotion: 'reduce',
		baseURL: process.env.PREVIEW_URL || 'http://127.0.0.1:4178'
	});
	const page = await context.newPage();
	await page.goto('/projects/');
	const cards = page.locator('.project-row');
	for (let i = 0; i < projects.length; i++) await cards.nth(i).scrollIntoViewIfNeeded();
	await page.waitForTimeout(500);
	await page.waitForLoadState('networkidle');
	// From here everything has to come from what was fetched ahead.
	await context.setOffline(true);
	for (const slug of projects) {
		await page.locator(`.project-row[href="/projects/${slug}"]`).tap();
		await expect
			.poll(() => page.locator('.project-hero .media-poster').evaluate((img) => (img as HTMLImageElement).naturalWidth), { message: slug })
			.toBeGreaterThan(0);
		if (slug === 'self-steering-scooter') await expect(page.getByRole('slider', { name: 'Handlebars' })).toBeVisible();
		await page.getByRole('link', { name: 'Close project', exact: true }).tap();
		await expect(page.getByRole('dialog')).toHaveCount(0);
	}
	await page.getByRole('link', { name: 'Steve Han.', exact: true }).tap();
	await expect(page.getByRole('heading', { level: 1 })).toHaveText('Steve Han.');
	await expect(page.locator('#selected-work')).toBeVisible();
	await context.close();
});

test('Data Saver keeps project covers from loading ahead', async ({ page }) => {
	await page.addInitScript(() => Object.defineProperty(navigator, 'connection', { value: { saveData: true } }));
	const covers: string[] = [];
	page.on('request', (request) => { if (/poster|opening|circuit-board|voxcraft\.webp/.test(request.url())) covers.push(request.url()); });
	await page.goto('/projects/');
	await page.waitForLoadState('networkidle');
	expect(covers).toEqual([]);
});
