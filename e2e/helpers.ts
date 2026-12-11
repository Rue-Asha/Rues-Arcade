import { expect, type APIRequestContext, type Locator, type Page, type TestInfo } from '@playwright/test';
import { spawn } from 'node:child_process';
import { rmSync } from 'node:fs';
import { resolve } from 'node:path';
import { playerId, type SavedPlayer } from '../src/lib/players.ts';
import type { ContentItem, ContentType, PairPlayed, Survey } from '../src/lib/content/types.ts';

export async function seedRoster(page: Page, names: string[]) {
	if (page.url() === 'about:blank') await page.goto('/');
	const players = names.map((name, i) => ({ id: `p${i + 1}`, name }));
	await page.evaluate((list) => localStorage.setItem('arcade:roster', JSON.stringify(list)), players);
	return players;
}

export async function seedContent(
	request: APIRequestContext,
	type: ContentType,
	rows: [string, string][] | string[]
) {
	const lines = rows.map((row) => (typeof row === 'string' ? row : `${row[0]} | ${row[1]}`));
	const res = await request.post(`/api/content/${type}/import`, { data: { text: lines.join('\n') } });
	expect(res.ok()).toBe(true);
}

// Kit's CSRF check rejects form-less writes without an origin header, so every players write goes through here
export function playerCall(
	request: APIRequestContext,
	origin: string,
	method: 'POST' | 'PATCH' | 'DELETE',
	path: string,
	name?: string
) {
	return request.fetch(`${origin}/api/players${path}`, {
		method,
		headers: { origin },
		data: name === undefined ? undefined : { name }
	});
}

export async function seedPlayers(request: APIRequestContext, origin: string, names: string[]) {
	const saved: SavedPlayer[] = [];
	for (const name of names) {
		const res = await playerCall(request, origin, 'POST', '', name);
		expect(res.status()).toBe(201);
		saved.push(await res.json());
	}
	return saved;
}

// Kit's CSRF check rejects writes without an origin header, so every content and played-with write sends one
export function writeHeaders(origin: string): { origin: string } {
	return { origin };
}

// saved players first, as player-<id> entries, then guests with guest ids; no test relies on name linking
export async function seedSavedRoster(page: Page, saved: SavedPlayer[], guests: string[] = []) {
	const players = [
		...saved.map((p) => ({ id: playerId(p.id), name: p.name })),
		...guests.map((name, i) => ({ id: `p${i + 1}`, name }))
	];
	await page.evaluate((list) => localStorage.setItem('arcade:roster', JSON.stringify(list)), players);
}

export async function surveyByQuestion(
	request: APIRequestContext,
	question: string,
	origin: string
): Promise<Survey> {
	const res = await request.get(`${origin}/api/content/feud_surveys`);
	expect(res.ok()).toBe(true);
	const found = ((await res.json()) as Survey[]).find((s) => s.question === question);
	expect(found, question).toBeDefined();
	return found!;
}

export async function surveyCard(page: Page, id: number): Promise<Locator> {
	const card = page.locator(`[data-survey="${id}"]`);
	const pager = page.getByRole('navigation', { name: 'Seiten', exact: true });
	if (await pager.count()) {
		const back = pager.getByRole('button', { name: 'Zurück', exact: true });
		while (await back.isEnabled()) await back.click();
		const next = pager.getByRole('button', { name: 'Weiter', exact: true });
		while ((await card.count()) === 0 && (await next.isEnabled())) await next.click();
	}
	await expect(card).toBeVisible();
	return card;
}

export async function chooseSurveys(page: Page, ids: number[]) {
	for (const id of ids)
		await (await surveyCard(page, id)).getByRole('button', { name: 'Wählen', exact: true }).click();
}

// every Feud round starts with the question covered and no team chosen
export async function openFaceoff(page: Page, team = 'Team A') {
	await page.getByRole('button', { name: 'Frage aufdecken', exact: true }).click();
	await page.getByRole('group', { name: 'Buzzer', exact: true }).getByRole('button', { name: team, exact: true }).click();
	await expect(page.getByRole('group', { name: 'Buzzer', exact: true })).toHaveCount(0);
}

export async function deleteSurvey(request: APIRequestContext, id: number, origin: string) {
	const res = await request.delete(`${origin}/api/content/feud_surveys/${id}`, { headers: writeHeaders(origin) });
	expect(res.status()).toBe(204);
}

export async function seedPlayed(request: APIRequestContext, surveyId: number, playerIds: number[], origin: string) {
	const res = await request.post(`${origin}/api/feud/played`, { headers: writeHeaders(origin), data: { surveyId, playerIds } });
	expect(res.status()).toBe(204);
}

export async function seedPairs(
	request: APIRequestContext,
	origin: string,
	pairs: { a: string; b: string; interchangeable?: boolean }[]
): Promise<ContentItem[]> {
	const saved: ContentItem[] = [];
	for (const data of pairs) {
		const res = await request.post(`${origin}/api/content/imposter_pairs`, { headers: writeHeaders(origin), data });
		expect(res.status()).toBe(201);
		saved.push(await res.json());
	}
	return saved;
}

export async function seedImposterPlayed(request: APIRequestContext, origin: string, pairId: number, playerIds: number[]) {
	const res = await request.post(`${origin}/api/imposter/played`, { headers: writeHeaders(origin), data: { pairId, playerIds } });
	expect(res.status()).toBe(204);
}

export async function imposterPlayed(request: APIRequestContext, origin: string): Promise<PairPlayed[]> {
	const res = await request.get(`${origin}/api/imposter/played`);
	expect(res.ok()).toBe(true);
	return res.json();
}

export const calm = (page: Page): Promise<void> => page.emulateMedia({ reducedMotion: 'reduce' });

// A check that something does not happen: `read()` must give `expected` on every look across `windowMs` (looks
// 50 ms apart), and the first look that differs fails the check.
export async function stays<T>(read: () => T | Promise<T>, expected: T, message?: string, windowMs = 800): Promise<void> {
	const window = Math.ceil(windowMs / 50) + 1;
	let looks = 0;
	let broken: unknown;
	await expect
		.poll(
			async () => {
				try {
					expect<unknown>(await read(), message).toEqual(expected);
				} catch (error) {
					broken ??= error;
				}
				return broken || ++looks >= window ? 'done' : 'watching';
			},
			{ intervals: [50], timeout: windowMs + 10_000 }
		)
		.toBe('done');
	if (broken) throw broken;
}

// The stage node the player sees; an outgoing one stays in the DOM for --dur-out after a phase change.
export function live(page: Page): Locator {
	return page.locator('[data-stage]:not([data-leaving])');
}

// Waits until no finite animation runs (stage out/in, reveals, winner pieces), no outgoing stage is left and no
// count-up is ticking. countUp is a requestAnimationFrame loop, not WAAPI, so the frame callbacks are counted.
export async function settled(page: Page) {
	await page.evaluate(async () => {
		const own = window.requestAnimationFrame;
		const drop = window.cancelAnimationFrame;
		const queued = new Set<number>();
		window.requestAnimationFrame = (cb) => {
			const id = own((t) => {
				queued.delete(id);
				cb(t);
			});
			queued.add(id);
			return id;
		};
		window.cancelAnimationFrame = (id) => {
			queued.delete(id);
			drop(id);
		};
		const frame = () => new Promise((ok) => own(ok));
		const finite = () =>
			document
				.getAnimations()
				.filter((a) => a.playState !== 'finished' && a.effect?.getTiming().iterations !== Infinity);
		// a loop that never ends must not hang the walk; the slowest finite motion settles well inside 300 rounds
		try {
			await frame();
			await frame();
			for (let round = 0; round < 300; round++) {
				const running = finite();
				if (!running.length && !queued.size && !document.querySelector('[data-leaving]')) break;
				await Promise.all(running.map((a) => a.finished.catch(() => {})));
				await frame();
			}
		} finally {
			window.requestAnimationFrame = own;
			window.cancelAnimationFrame = drop;
		}
	});
}

// The shared e2e DB is never empty for long, so tests that need it empty run their own server on a DB file
// that doesn't exist yet.
export async function emptyServer(info: TestInfo, name: string, cwd = process.env.E2E_APP_DIR) {
	const db = resolve(`.e2e/empty-${name}-${info.project.name}-${process.pid}.db`);
	const server = spawn('node', [resolve(process.env.E2E_APP_DIR ?? '.', 'build')], {
		cwd,
		stdio: ['ignore', 'pipe', 'inherit'],
		env: { ...process.env, HOST: '127.0.0.1', PORT: '0', PROTOCOL_HEADER: 'x-forwarded-proto', DATABASE_PATH: db }
	});
	const origin = await new Promise<string>((ok, fail) => {
		server.stdout.on('data', (b) => {
			const m = /Listening on (http:\/\/\S+)/.exec(String(b));
			if (m) ok(m[1].replace(/\/$/, ''));
		});
		server.once('exit', (code) => fail(new Error(`server exited with ${code}`)));
	});
	return {
		origin,
		db,
		close() {
			server.kill();
			for (const f of [db, `${db}-wal`, `${db}-shm`]) rmSync(f, { force: true });
		}
	};
}

// pointer-events is inherited, so a child that sets it back would take taps through the decoration
export function decoAudit(page: Page) {
	return page.evaluate(() =>
		[...document.querySelectorAll<HTMLElement>('[data-deco]')].flatMap((root) => {
			const name = root.dataset.motif ?? 'deco';
			const found: string[] = [];
			if (root.getAttribute('aria-hidden') !== 'true') found.push(`${name}: not aria-hidden`);
			for (const el of [root, ...root.querySelectorAll('*')])
				if (getComputedStyle(el).pointerEvents !== 'none')
					found.push(`${name}: ${el.tagName.toLowerCase()} takes pointer events`);
			return found;
		})
	);
}
