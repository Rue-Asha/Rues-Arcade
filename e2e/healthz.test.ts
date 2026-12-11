import { tmpdir } from 'node:os';
import { DatabaseSync } from 'node:sqlite';
import { expect, test } from './fixtures.ts';
import { emptyServer } from './helpers.ts';

test('Scenario: Healthy server @smoke', async ({ request }) => {
	const res = await request.get('/healthz');
	expect(res.status()).toBe(200);
});

test('Scenario: Server starts from any working directory @smoke', async ({ request }, info) => {
	const server = await emptyServer(info, 'cwd', tmpdir());
	try {
		const res = await request.get(`${server.origin}/healthz`);
		expect(res.status()).toBe(200);
		const db = new DatabaseSync(server.db, { readOnly: true });
		const names = db.prepare('SELECT name FROM schema_migrations').all().map((r) => r.name);
		db.close();
		expect(names).toContain('0001_content.sql');
	} finally {
		server.close();
	}
});
