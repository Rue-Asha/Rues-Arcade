import type { Page } from '@playwright/test';
import { expect, test } from './fixtures.ts';
import { calm, emptyServer, seedPairs, seedPlayers, seedSavedRoster } from './helpers.ts';

type Server = Awaited<ReturnType<typeof emptyServer>>;

const CONTROL = 'Wer kennt die Frage?';
const NOBODY = 'Noch niemand aus dieser Runde.';

// roster order is the round order: saved players first, then guests
async function begin(page: Page, request: Parameters<typeof seedPlayers>[0], server: Server, saved: string[], guests: string[], extra: string[] = []) {
	const everyone = await seedPlayers(request, server.origin, [...saved, ...extra]);
	await page.goto(`${server.origin}/`);
	await seedSavedRoster(page, everyone.slice(0, saved.length), guests);
	await page.goto(`${server.origin}/spiele/imposter`);
	await page.getByRole('button', { name: "Los geht's" }).click();
	await expect(page).toHaveURL(/\/spiele\/imposter\/lobby$/);
	await page.getByRole('button', { name: "Los geht's" }).click();
	await expect(page).toHaveURL(/\/spiele\/imposter\/spielen$/);
	return { saved: everyone.slice(0, saved.length), outside: everyone.slice(saved.length) };
}

const control = (page: Page) => page.getByRole('button', { name: CONTROL, exact: true });

async function holdControl(page: Page) {
	await control(page).scrollIntoViewIfNeeded();
	const box = (await control(page).boundingBox())!;
	await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
	await page.mouse.down();
}

async function names(page: Page) {
	await holdControl(page);
	const known = page.getByTestId('known');
	await expect(known).toBeVisible();
	const list = await known.getByRole('listitem').allTextContents();
	if (!list.length) await expect(known.getByText(NOBODY, { exact: true })).toBeVisible();
	await page.mouse.up();
	await expect(known).toHaveCount(0);
	return list;
}

async function readAll(page: Page, players: string[]) {
	for (const name of players) {
		await page.getByRole('button', { name: `${name} ist bereit`, exact: true }).click();
		const box = (await page.getByRole('button', { name: 'Gedrückt halten' }).boundingBox())!;
		await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
		await page.mouse.down();
		await expect(page.getByTestId('question')).toBeVisible();
		await page.mouse.up();
	}
}

test.beforeEach(async ({ page }) => {
	await calm(page);
});

test('Scenario: Imposter later round shows earlier records', async ({ page, request }, info) => {
	const server = await emptyServer(info, 'imposter-known-later');
	try {
		await seedPairs(request, server.origin, [{ a: 'Crew?', b: 'Imposter?' }]);
		await begin(page, request, server, ['Alex', 'Bo', 'Cleo'], []);
		await readAll(page, ['Alex', 'Bo', 'Cleo']);
		const posted = page.waitForResponse((r) => r.url().endsWith('/api/imposter/played') && r.request().method() === 'POST');
		await page.getByRole('button', { name: 'Crew-Frage aufdecken', exact: true }).click();
		expect((await posted).status()).toBe(204);
		await page.getByRole('button', { name: 'Weiter zum Imposter', exact: true }).click();
		await page.getByRole('button', { name: 'Imposter aufdecken', exact: true }).click();
		await page.getByRole('button', { name: 'Nächste Runde', exact: true }).click();
		await expect(page.getByText('Runde 2')).toBeVisible();

		await expect(control(page)).toBeVisible();
		expect(await names(page)).toEqual(['Alex', 'Bo', 'Cleo']);
	} finally {
		server.close();
	}
});

