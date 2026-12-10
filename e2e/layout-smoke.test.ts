import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { expect, test } from './fixtures.ts';
import { start } from '../src/lib/demo/runner.ts';
import type { DemoScript, GameDef } from '../src/lib/engine/types.ts';
import { F7, seated } from '../src/lib/games/clocktower/fixtures.ts';
import type { ClocktowerAction } from '../src/lib/games/clocktower/types.ts';
import { demo as codesDemo } from '../src/lib/games/codes/demo.ts';
import { codes } from '../src/lib/games/codes/engine.ts';
import { demo as duckDemo } from '../src/lib/games/duck/demo.ts';
import { duck } from '../src/lib/games/duck/engine.ts';
import { demo as feudDemo } from '../src/lib/games/feud/demo.ts';
import { feud } from '../src/lib/games/feud/engine.ts';
import { demo as imposterDemo } from '../src/lib/games/imposter/demo.ts';
import { imposter } from '../src/lib/games/imposter/engine.ts';
import { demo as mostLikelyDemo } from '../src/lib/games/most-likely/demo.ts';
import { mostLikely } from '../src/lib/games/most-likely/engine.ts';
import { demo as wavelengthDemo } from '../src/lib/games/wavelength/demo.ts';
import { wavelength } from '../src/lib/games/wavelength/engine.ts';
import { play, seedClocktower } from './clocktower-session.ts';
import { calm, seedRoster } from './helpers.ts';
import { day1 } from './walks/clocktower-day.ts';

type Game = [GameDef<any, any, any>, DemoScript<any, any>];

const games: Game[] = [
	[imposter, imposterDemo],
	[wavelength, wavelengthDemo],
	[codes, codesDemo],
	[duck, duckDemo],
	[mostLikely, mostLikelyDemo],
	[feud, feudDemo]
];

// a game's slug is its route; Clocktower has no content of its own, so no Inhalte page
const withContent = games.map(([def]) => def.slug);
const slugs = [...withContent, 'clocktower'];

const reveal = seated(F7).seats.flatMap((): ClocktowerAction[] => [{ type: 'show' }, { type: 'hide' }]);
const night = play(play(seated(F7), reveal), Array.from({ length: 3 }, (): ClocktowerAction => ({ type: 'next' })));

type Session = { name: string; slug: string; open: (page: Page) => Promise<void> };

// a running game as the engine starts it from its demo, plus Clocktower's night and its day, which has its own sky
const sessions: Session[] = [
	...games.map(([def, script]) => ({
		name: def.slug,
		slug: def.slug,
		open: (page: Page) =>
			page.evaluate(
				([key, value]) => localStorage.setItem(key, value),
				[`arcade:session:${def.slug}`, JSON.stringify({ v: def.stateVersion, state: start(def, script).state })]
			)
	})),
	{ name: 'clocktower night', slug: 'clocktower', open: (page) => seedClocktower(page, night) },
	{ name: 'clocktower day', slug: 'clocktower', open: (page) => seedClocktower(page, day1(seated(F7))) }
];

// opens every core page in turn, the play screens with their session in place
async function tour(page: Page, visit: (name: string) => Promise<void>) {
	await calm(page);
	await seedRoster(page, ['Alex', 'Bo', 'Cleo', 'Dani', 'Eli']);
	const pages = [
		{ name: 'Home', path: '/' },
		...slugs.map((slug) => ({ name: `Start ${slug}`, path: `/spiele/${slug}` })),
		{ name: 'Spieler', path: '/spieler' },
		...withContent.map((slug) => ({ name: `Inhalte ${slug}`, path: `/spiele/${slug}/inhalte` }))
	];
	for (const { name, path } of pages) {
		await page.goto(path);
		await expect(page.getByRole('heading', { level: 1 }).first(), name).toBeVisible();
		await visit(name);
	}
	for (const { name, slug, open } of sessions) {
		await open(page);
		await page.goto(`/spiele/${slug}/spielen`);
		await expect(page.getByRole('button', { name: 'Spiel beenden', exact: true }), name).toBeVisible();
		await visit(`Play ${name}`);
	}
}

test('Scenario: Core pages do not scroll sideways @both', async ({ page }) => {
	test.slow();
	await tour(page, async (name) => {
		const { scroll, client } = await page.evaluate(() => ({
			scroll: document.documentElement.scrollWidth,
			client: document.documentElement.clientWidth
		}));
		expect(scroll, name).toBeLessThanOrEqual(client);
	});
});

test('Scenario: Core pages load nothing from other origins @both', async ({ page, server }) => {
	test.slow();
	const foreign: string[] = [];
	page.on('request', (req) => {
		const url = new URL(req.url());
		if (/^https?:$/.test(url.protocol) && url.origin !== server.origin) foreign.push(req.url());
	});
	await tour(page, async () => {});
	expect(foreign).toEqual([]);
});

test('Scenario: Core pages have no serious accessibility violations @both', async ({ page }) => {
	// an axe scan per core page took 100 s on the shared CI runner, over the 90 s test.slow() gives
	test.setTimeout(240_000);
	await tour(page, async (name) => {
		const { violations, passes } = await new AxeBuilder({ page })
			.withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
			.analyze();
		expect(passes.length, `${name}: axe ran`).toBeGreaterThan(0);
		const serious = violations
			.filter((v) => v.impact === 'serious' || v.impact === 'critical')
			.map((v) => `${v.id} (${v.impact}): ${v.nodes.map((n) => n.target.join(' ')).join(' | ')}`);
		expect(serious, name).toEqual([]);
	});
});
