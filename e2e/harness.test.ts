import { resolve } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { devDbBeforeBoot, devDbNow, expect, test } from './fixtures.ts';
import { stays } from './helpers.ts';

test('Scenario: App is hydrated before tests interact', async ({ page }) => {
	await page.goto('/');
	expect(await page.locator('html[data-hydrated]').count()).toBe(1);

	await page.reload();
	expect(await page.locator('html[data-hydrated]').count()).toBe(1);

	await page.goto('/spieler');
	expect(await page.locator('html[data-hydrated]').count()).toBe(1);
});

test('Scenario: Each worker gets its own server and database', async ({ request, server, baseURL }, info) => {
	expect((await request.get('/healthz')).status()).toBe(200);

	expect(server.port).toBe(Number(process.env.PORT ?? 4173) + info.workerIndex);
	expect(server.db).toBe(resolve(`.e2e/${server.port}.db`));
	expect(server.origin).toBe(`http://localhost:${server.port}`);
	expect(baseURL).toBe(server.origin);
	const db = new DatabaseSync(server.db, { readOnly: true });
	const names = db.prepare('SELECT name FROM schema_migrations').all().map((r) => r.name);
	db.close();
	expect(names).toContain('0001_content.sql');
	expect(devDbNow(), 'the dev database rues-arcade.db is untouched').toBe(devDbBeforeBoot);
});

test('Scenario: A nothing-happens check watches an explicit window', async () => {
	let reads = 0;
	await stays(() => (reads++, 'still'), 'still', 'steady value', 400);
	// looks are 50 ms apart, so 9 looks span the 400 ms window
	expect(reads).toBeGreaterThanOrEqual(9);

	reads = 0;
	await expect(stays(() => (++reads < 3 ? 'still' : 'moved'), 'still', 'moving value', 400)).rejects.toThrow(/moving value/);
	expect(reads).toBe(3);
});
