import type { Page } from '@playwright/test';
import { expect, test } from './fixtures.ts';
import { demo as duckDemo } from '../src/lib/games/duck/demo.ts';
import { calm, decoAudit, emptyServer, live, seedRoster } from './helpers.ts';

const DUCK_STEPS = duckDemo.steps.length;
const names = ['Alex', 'Bo', 'Cleo', 'Dani'];
const crew = (n: number) => Array.from({ length: n }, (_, i) => `Spieler ${i + 1}`);

test.beforeEach(async ({ page }) => {
	await calm(page);
});

const saved = (page: Page) =>
	page.evaluate(() => JSON.parse(localStorage.getItem('arcade:session:duck')!).state);

async function startGame(page: Page, target = 10) {
	await seedRoster(page, names);
	await page.goto('/spiele/duck/lobby');
	await page.getByRole('group', { name: 'Zielpunkte' }).getByRole('button', { name: String(target), exact: true }).click();
	await page.getByRole('button', { name: "Los geht's" }).click();
	await expect(page).toHaveURL(/\/spiele\/duck\/spielen$/);
}

test('Scenario: Duck lobby offers Zielpunkte', async ({ page }) => {
	await seedRoster(page, names);
	await page.goto('/spiele/duck/lobby');

	const target = page.getByRole('group', { name: 'Zielpunkte' });
	await expect(target.getByRole('button')).toHaveText(['10', '20', '30', '40', '50']);
	await expect(target.getByRole('button', { name: '10', exact: true })).toHaveAttribute('aria-pressed', 'true');
	await expect(target.locator('[aria-pressed="true"]')).toHaveCount(1);
	await expect(page.getByRole('button', { name: "Los geht's" })).toBeEnabled();
});

test('Scenario: Duck needs four players', async ({ page }) => {
	await seedRoster(page, names.slice(0, 3));
	await page.goto('/spiele/duck');

	await expect(page.getByRole('button', { name: "Los geht's" })).toBeDisabled();
	await expect(page.getByText('mind. 4 Spieler')).toBeVisible();
});

test('Scenario: Duck roster above maximum asks who plays', async ({ page }) => {
	await seedRoster(page, crew(17));
	await page.goto('/spiele/duck/lobby');

	await expect(page.getByText('Wer spielt mit?', { exact: true })).toBeVisible();
	await expect(page.getByRole('checkbox')).toHaveCount(17);
	await expect(page.getByText(/höchstens 16/)).toBeVisible();
	const next = page.getByRole('button', { name: 'Weiter' });
	await expect(next).toBeDisabled();

	await page.getByRole('checkbox', { name: 'Spieler 17' }).uncheck();
	await expect(next).toBeEnabled();
	for (let i = 1; i <= 12; i++) await page.getByRole('checkbox', { name: `Spieler ${i}`, exact: true }).uncheck();
	await expect(next).toBeEnabled();
	await page.getByRole('checkbox', { name: 'Spieler 13', exact: true }).uncheck();
	await expect(next).toBeDisabled();
	await page.getByRole('checkbox', { name: 'Spieler 13', exact: true }).check();

	await next.click();
	await expect(page.getByRole('checkbox')).toHaveCount(0);
	await expect(page.getByRole('group', { name: 'Zielpunkte' })).toBeVisible();
});

test('Scenario: Duck target survives reload', async ({ page }) => {
	await startGame(page, 30);
	await expect(page.getByText('Ziel: 30 Punkte', { exact: true })).toBeVisible();
	const before = await saved(page);
	expect(before.target).toBe(30);
	expect(before.phase).toBe('reveal');

	await page.reload();
	await expect(page.getByText('Ziel: 30 Punkte', { exact: true })).toBeVisible();
	await expect(page.getByText(/verworfen/)).toHaveCount(0);
	const after = await saved(page);
	expect(after.phase).toBe('reveal');
	expect(after.word).toEqual(before.word);
	expect(after.players.map((p: { name: string }) => p.name)).toEqual(names);
});

const press = (page: Page, name: string) => page.getByRole('button', { name, exact: true }).click();

const card = (page: Page, name: string) =>
	page.getByRole('list', { name: 'Wertung' }).getByRole('listitem', { name, exact: true });

async function tapBox(page: Page, name: string, points: number) {
	await card(page, name)
		.getByRole('button', { name: points === 1 ? '1 Punkt' : `${points} Punkte`, exact: true })
		.click();
}

async function tapLetter(page: Page, name: string, letter: string) {
	await card(page, name).getByRole('button', { name: letter, exact: true }).click();
}

async function toScoring(page: Page) {
	await press(page, 'Wort aufdecken');
	await press(page, 'Wort spielen');
	await expect(page.getByRole('list', { name: 'Wertung' })).toBeVisible();
}

test('Scenario: Duck word revealed to everyone', async ({ page }) => {
	await startGame(page);
	const { players, chuck, word } = await saved(page);
	const holder = players[chuck].name;
	await expect(page.getByText(`Ein Reim-Match mit ${holder} bringt +2 Extrapunkte.`, { exact: true })).toBeVisible();
	await expect(page.getByText(word.a, { exact: true })).toHaveCount(0);

	await press(page, 'Wort aufdecken');
	await expect(page.getByTestId('word')).toHaveText(word.a);
	await press(page, 'Wort spielen');
	await expect(page.getByRole('list', { name: 'Wertung' }).getByRole('listitem')).toHaveCount(4);
	await expect(page.getByRole('heading', { name: word.a, exact: true })).toBeVisible();
});

test('Scenario: Duck skip can be cancelled', async ({ page }) => {
	await startGame(page);
	const { word } = await saved(page);
	await press(page, 'Wort aufdecken');
	await press(page, 'Überspringen');
	const dialog = page.getByRole('dialog', { name: 'Wort überspringen?' });
	await expect(dialog).toBeVisible();
	await dialog.getByRole('button', { name: 'Abbrechen', exact: true }).click();
	await expect(dialog).toHaveCount(0);
	await expect(page.getByTestId('word')).toHaveText(word.a);
	expect((await saved(page)).word).toEqual(word);
});

test('Scenario: Chuck shown in banner, scoring card and standings', async ({ page }) => {
	await startGame(page);
	const { players, chuck } = await saved(page);
	const holder = players[chuck].name;
	const next = players[(chuck + 1) % 4].name;

	await expect(page.getByText('Chuck the Duck', { exact: true })).toBeVisible();
	await expect(page.getByRole('heading', { name: holder, exact: true })).toBeVisible();

	await toScoring(page);
	await expect(card(page, holder).getByText('Chuck', { exact: true })).toBeVisible();
	for (const p of players.filter((_: unknown, i: number) => i !== chuck))
		await expect(card(page, p.name).getByText('Chuck', { exact: true })).toHaveCount(0);

	await press(page, 'Weiter');
	await expect(page.getByText(`Als Nächstes bekommt ${next} Chuck the Duck.`, { exact: true })).toBeVisible();
});

test('Scenario: Duck standings sorted with struck letters', async ({ page }) => {
	await startGame(page);
	await toScoring(page);
	await tapBox(page, 'Alex', 3);
	await tapBox(page, 'Cleo', 5);
	await tapBox(page, 'Dani', 1);
	await tapLetter(page, 'Bo', 'Y');
	await press(page, 'Weiter');

	const rows = live(page).getByRole('region', { name: 'Punktestand' }).getByRole('listitem');
	await expect(rows.locator('.who')).toHaveText(['Cleo', 'Alex', 'Dani', 'Bo']);
	await expect(rows.locator('.pts')).toHaveText(['5', '3', '1', '0']);
	await expect(rows.nth(3).locator('s')).toHaveText(['Y']);
	for (let i = 0; i < 3; i++) await expect(rows.nth(i).locator('s')).toHaveCount(0);
});

test('Scenario: Duck tie at the top reads Unentschieden', async ({ page }) => {
	await startGame(page);
	await toScoring(page);
	await tapBox(page, 'Alex', 10);
	await tapBox(page, 'Bo', 10);
	await tapBox(page, 'Cleo', 4);
	await tapBox(page, 'Dani', 4);
	await press(page, 'Weiter');

	await expect(live(page).getByRole('heading', { name: 'Unentschieden', exact: true })).toBeVisible();
	await expect(page.getByText('Gewinner', { exact: true })).toHaveCount(0);
	await expect(live(page).getByText('Alex · Bo', { exact: true })).toBeVisible();
	const rows = live(page).getByRole('region', { name: 'Punktestand' }).getByRole('listitem');
	await expect(rows.locator('.who')).toHaveText(['Alex', 'Bo', 'Cleo', 'Dani']);
	await expect(rows.locator('.rank')).toHaveText(['1', '1', '3', '3']);
});

test('Scenario: Full Duck game @smoke @both', async ({ page }) => {
	await startGame(page);
	await toScoring(page);
	await tapBox(page, 'Dani', 10);
	await tapBox(page, 'Alex', 2);
	await press(page, 'Weiter');

	await expect(page.getByText('Gewinner', { exact: true })).toBeVisible();
	await expect(live(page).getByRole('heading', { name: 'Dani', exact: true })).toBeVisible();
	await expect(page.getByText('Zielpunktzahl von 10 erreicht.', { exact: true })).toBeVisible();
	await expect(live(page).getByRole('region', { name: 'Punktestand' }).locator('.who')).toHaveText(['Dani', 'Alex', 'Bo', 'Cleo']);

	await press(page, 'Neue Runde');
	await expect(page.getByRole('button', { name: 'Wort aufdecken' })).toBeVisible();
	const board = live(page).getByRole('region', { name: 'Punktestand' }).getByRole('listitem');
	await expect(board.locator('.who')).toHaveText(names);
	await expect(board.locator('.pts')).toHaveText(['0', '0', '0', '0']);
	await expect(board.locator('s')).toHaveCount(0);
	const s = await saved(page);
	expect(s.phase).toBe('reveal');
	expect(s.scores).toEqual([0, 0, 0, 0]);
	expect(s.lives).toEqual([5, 5, 5, 5]);
});

test('Scenario: Duck game over uses the winner frame', async ({ page }) => {
	await startGame(page);
	await toScoring(page);
	await tapBox(page, 'Dani', 10);
	await press(page, 'Weiter');

	const stage = live(page).locator('[data-frame="stage"]');
	await expect(stage.getByRole('heading', { level: 2 })).toHaveCount(1);
	await expect(stage.getByRole('heading', { name: 'Dani', exact: true })).toBeVisible();
	await expect(stage.getByText('Zielpunktzahl von 10 erreicht.', { exact: true })).toBeVisible();
	await expect(stage.getByRole('button', { name: 'Neue Runde', exact: true })).toBeVisible();
	await expect(page.getByRole('region', { name: 'Punktestand' })).toHaveCount(1);
	await expect(live(page).locator('[data-frame="rail"]').getByRole('region', { name: 'Punktestand' })).toHaveCount(1);
});

test('Scenario: Duck session resumes after reload', async ({ page }) => {
	await startGame(page);
	await toScoring(page);
	await tapBox(page, 'Bo', 3);
	await tapLetter(page, 'Cleo', 'K');
	const before = await saved(page);

	const check = async () => {
		await expect(card(page, 'Bo').locator('.total')).toHaveText('3/10');
		await expect(card(page, 'Bo').getByRole('button', { name: '3 Punkte', exact: true })).toHaveAttribute('aria-pressed', 'true');
		await expect(card(page, 'Cleo').locator('s')).toHaveText(['K', 'Y']);
		await expect(card(page, before.players[before.chuck].name).getByText('Chuck', { exact: true })).toBeVisible();
	};
	await check();
	await page.reload();
	await check();
	await expect(page.getByText(/verworfen/)).toHaveCount(0);
	expect(await saved(page)).toEqual(before);
});

test('Scenario: Leaving Duck asks for confirmation', async ({ page }) => {
	await startGame(page);
	await toScoring(page);
	await press(page, 'Spiel beenden');
	const dialog = page.getByRole('dialog', { name: 'Spiel beenden?' });
	await expect(dialog).toBeVisible();
	await dialog.getByRole('button', { name: 'Weiterspielen', exact: true }).click();
	await expect(dialog).toHaveCount(0);
	await expect(page.getByRole('list', { name: 'Wertung' })).toBeVisible();
	expect((await saved(page)).phase).toBe('scoring');
});

test('Scenario: Duck copy reads neutral', async ({ page }) => {
	const texts: string[] = [];
	const collect = async () => texts.push(await page.locator('body').innerText());

	await seedRoster(page, names);
	await page.goto('/spiele/duck');
	await collect();
	await page.goto('/spiele/duck/lobby');
	await collect();
	await press(page, "Los geht's");
	await collect();
	await press(page, 'Überspringen');
	await collect();
	await page.getByRole('dialog').getByRole('button', { name: 'Abbrechen', exact: true }).click();
	await press(page, 'Wort aufdecken');
	await collect();
	await press(page, 'Wort spielen');
	await tapBox(page, 'Alex', 3);
	await tapLetter(page, 'Bo', 'U');
	await collect();
	await press(page, 'Weiter');
	await collect();
	await press(page, 'Nächstes Wort');
	await toScoring(page);
	await tapBox(page, 'Cleo', 10);
	await press(page, 'Weiter');
	await expect(page.getByText('Gewinner', { exact: true })).toBeVisible();
	await collect();

	expect(texts).toHaveLength(8);
	for (const text of texts) {
		expect(text).not.toContain('!');
		expect(text).not.toMatch(/\p{Extended_Pictographic}/u);
	}
});

test('Scenario: Duck demo by tapping highlighted controls', async ({ page }, info) => {
	test.setTimeout(90_000);
	const server = await emptyServer(info, 'duck-demo');
	try {
		// a fresh database holds the 750 seeded words, the demo must not need any of them; one DELETE per word,
		// sent in batches so the setup stays short; Kit's CSRF check wants the Origin on a DELETE to another host
		const api = `${server.origin}/api/content/duck_words`;
		const ids: number[] = (await (await page.request.get(api)).json()).map((w: { id: number }) => w.id);
		for (let i = 0; i < ids.length; i += 50) {
			const done = await Promise.all(
				ids.slice(i, i + 50).map((id) => page.request.delete(`${api}/${id}`, { headers: { origin: server.origin } }))
			);
			expect(done.every((r) => r.ok())).toBe(true);
		}
		expect(await (await page.request.get(api)).json()).toEqual([]);
		await page.goto(`${server.origin}/spiele/duck`);
		await page.getByRole('link', { name: 'Demo', exact: true }).click();
		await expect(page).toHaveURL(/\/spiele\/duck\/demo\?from=/);

		const progress = page.getByText(/^Demo · Schritt \d+\/\d+$/);
		const total = Number((await progress.textContent())!.split('/').at(-1));
		expect(total).toBe(DUCK_STEPS);
		for (let n = 1; n <= total; n++) {
			await expect(progress).toHaveText(`Demo · Schritt ${n}/${total}`);
			const expected = page.locator('[data-demo="expected"]');
			await expect(expected).toHaveCount(1);
			if (n === 1) await expect(page.getByRole('button', { name: 'Überspringen' })).toBeDisabled();
			if (n >= total - 1) await expect(page.getByRole('complementary', { name: 'Demo' }).getByText(duckDemo.steps[n - 1].tip, { exact: true })).toBeVisible();
			await expected.click();
		}
		await expect(page.getByText('Demo beendet', { exact: true })).toBeVisible();
		await expect(page.locator('[data-demo="expected"]')).toHaveCount(0);
	} finally {
		server.close();
	}
});

test('Scenario: Duck art on tile and start screen', async ({ page }) => {
	await seedRoster(page, names);
	const DUCK = 'rgb(255, 159, 67)';
	const drawn = (art: ReturnType<Page['locator']>) =>
		art.evaluate((root) => {
			const shapes = [...root.querySelectorAll('path, circle, ellipse, rect, polygon, line')];
			const own = shapes.filter((s) => !s.closest('pattern'));
			const colours = own.flatMap((s) => [getComputedStyle(s).fill, getComputedStyle(s).stroke]);
			return { shapes: own.length, colours };
		});

	await page.goto('/');
	const tile = page.getByRole('link', { name: /What Rhymes with Duck/ }).locator('[data-deco][data-motif="duck"]');
	await expect(tile).toHaveCount(1);
	await expect(tile).toHaveAttribute('aria-hidden', 'true');
	const onTile = await drawn(tile);
	expect(onTile.shapes).toBeGreaterThan(0);
	expect(onTile.colours).toContain(DUCK);
	expect(await decoAudit(page)).toEqual([]);

	await page.goto('/spiele/duck');
	const banner = page.locator('header').filter({ has: page.getByRole('heading', { level: 1 }) });
	const art = banner.locator('[data-deco][data-motif="duck"]');
	await expect(art).toHaveCount(1);
	await expect(art).toHaveAttribute('aria-hidden', 'true');
	const onStart = await drawn(art);
	expect(onStart.shapes).toBeGreaterThan(0);
	await expect(art.getByText('Haus', { exact: true })).toBeAttached();
	await expect(art.getByText('Maus', { exact: true })).toBeAttached();
	expect(onStart.colours).toContain(DUCK);
	expect(await decoAudit(page)).toEqual([]);
});
