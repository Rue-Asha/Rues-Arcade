import type { APIRequestContext, Page } from '@playwright/test';
import { expect, test } from './fixtures.ts';
import { board } from '../src/lib/content/survey.ts';
import type { Survey } from '../src/lib/content/types.ts';
import {
	calm,
	chooseSurveys,
	deleteSurvey,
	emptyServer,
	live,
	openFaceoff,
	seedPlayed,
	seedPlayers,
	seedSavedRoster,
	surveyByQuestion,
	writeHeaders
} from './helpers.ts';

const CREW = ['Alex', 'Bo', 'Cleo', 'Dani'];
// seeded surveys: six answers (Getränke 45 ... ), six answers, eight answers
const PARTY = 'Nenne etwas, das auf Partys immer ausgeht';
const GHOST = 'Was würdest du tun, wenn du einen Geist siehst?';
const HOLES = 'Nenne etwas, das voller Löcher sein kann';

type Server = Awaited<ReturnType<typeof emptyServer>>;

// teams are dealt alternately: Team A = Alex, Cleo; Team B = Bo, Dani. Team A buzzes first in round 1, Team B in round 2.
async function begin(page: Page, request: APIRequestContext, server: Server, questions: string[], extra: string[] = []) {
	const everyone = await seedPlayers(request, server.origin, [...CREW, ...extra]);
	const crew = everyone.slice(0, CREW.length);
	const others = everyone.slice(CREW.length);
	const surveys: Survey[] = [];
	for (const q of questions) surveys.push(await surveyByQuestion(request, q, server.origin));
	await page.goto(`${server.origin}/`);
	await seedSavedRoster(page, crew);
	await page.goto(`${server.origin}/spiele/family-feud/lobby`);
	await page.getByRole('button', { name: String(questions.length), exact: true }).click();
	await page.getByRole('button', { name: 'Weiter' }).click();
	await expect(page.getByRole('heading', { name: 'Umfragen', exact: true })).toBeVisible();
	await chooseSurveys(page, surveys.map((s) => s.id));
	await page.getByRole('button', { name: 'Start', exact: true }).click();
	await page.waitForURL('**/spielen');
	return { crew, others, surveys };
}

const tile = (page: Page, i: number) => live(page).locator(`[data-tile="${i}"]`);
const pick = (page: Page, i: number) => tile(page, i).getByRole('button');
const press = (page: Page, name: string) => page.getByRole('button', { name, exact: true }).click();
const versus = (page: Page) => live(page).getByRole('region', { name: 'Spielstand' });
const handoff = (page: Page) => live(page).getByTestId('handoff');

// the buzzing team's first face-off answer is #1, so that team chooses at once
async function toBoard(page: Page, choice: 'Spielen' | 'Passen' = 'Spielen', team = 'Team A') {
	await openFaceoff(page, team);
	await pick(page, 0).click();
	await expect(handoff(page)).toBeVisible();
	await expect(handoff(page).getByRole('heading', { name: team, exact: true })).toBeVisible();
	await live(page).getByRole('button', { name: choice, exact: true }).click();
	await expect(handoff(page)).toHaveCount(0);
}

test('Scenario: Feud game over uses the winner frame', async ({ page, request }, info) => {
	await calm(page);
	const server = await emptyServer(info, 'feud-over');
	try {
		const { surveys } = await begin(page, request, server, [PARTY, GHOST]);
		await fullGame(page, surveys);
		const stage = live(page).locator('[data-frame="stage"]');
		await expect(stage.getByText('Gewinner', { exact: true })).toBeVisible();
		await expect(stage.getByRole('heading', { name: 'Team A', exact: true })).toBeVisible();
		await expect(stage.getByRole('button')).toHaveCount(0);
		await expect(page.getByRole('region', { name: 'Punktestand' })).toHaveCount(1);
		await expect(live(page).locator('[data-frame="rail"]').getByRole('region', { name: 'Punktestand' })).toHaveCount(1);
	} finally {
		server.close();
	}
});

const pods = (page: Page, n: number) => page.getByRole('img', { name: `${n} von 3 Fehlern` });
const pot = (page: Page) => page.getByTestId('pot');
const score = (page: Page, team: 0 | 1) => versus(page).getByTestId(`score-${team}`);
const total = (s: Survey, upto = Infinity) => board(s).slice(0, upto).reduce((sum, a) => sum + a.points, 0);

async function strikeOut(page: Page) {
	for (let i = 0; i < 3; i++) await press(page, 'Fehler');
	await expect(handoff(page)).toBeVisible();
	await live(page).getByRole('button', { name: 'Weiter', exact: true }).click();
}

// Round 1: Alex hits #1 for Team A, who play and clear the board. Round 2: Dani hits #1 for Team B, who play and
// strike out after tile 2; Team A steal tile 3. `snap` sees every screen.
async function fullGame(page: Page, [first, second]: Survey[], snap: () => Promise<void> = async () => {}) {
	await snap();
	await toBoard(page);
	await snap();
	for (let i = 1; i < board(first).length; i++) await pick(page, i).click();
	await expect(page.getByTestId('points')).toHaveText(`+${total(first)}`);
	await snap();
	await press(page, 'Nächste Runde');
	await snap();
	await toBoard(page, 'Spielen', 'Team B');
	await pick(page, 1).click();
	await strikeOut(page);
	await snap();
	await pick(page, 2).click();
	const gain = total(second, 3) * 2;
	await expect(page.getByTestId('points')).toHaveText(`+${gain}`);
	await snap();
	await press(page, 'Zum Ergebnis');
	await expect(page.getByText('Gewinner', { exact: true })).toBeVisible();
	await snap();
	return { a: total(first) + gain, b: 0 };
}

test('Scenario: Full Feud game @smoke @both', async ({ page, request }, info) => {
	await calm(page);
	const server = await emptyServer(info, 'feud-full');
	try {
		const { surveys } = await begin(page, request, server, [PARTY, GHOST]);
		const { a, b } = await fullGame(page, surveys);

		await expect(page.getByRole('heading', { name: 'Team A', exact: true })).toBeVisible();
		const rows = page.getByRole('region', { name: 'Punktestand' }).getByRole('listitem');
		await expect(rows.nth(0)).toContainText('Team A');
		await expect(rows.nth(0).locator('.pts')).toHaveText(String(a));
		await expect(rows.nth(1)).toContainText('Team B');
		await expect(rows.nth(1).locator('.pts')).toHaveText(String(b));
	} finally {
		server.close();
	}
});

test('Scenario: Feud copy reads neutral', async ({ page, request }, info) => {
	await calm(page);
	const server = await emptyServer(info, 'feud-copy');
	try {
		const { surveys } = await begin(page, request, server, [PARTY, GHOST]);
		const seen: string[] = [];
		await fullGame(page, surveys, async () => {
			await expect(page.locator('[data-stage]')).toHaveCount(1);
			seen.push(await page.evaluate(() => document.body.innerText));
		});

		expect(seen.length).toBeGreaterThan(6);
		for (const text of seen) {
			expect(text).not.toContain('!');
			expect(text).not.toMatch(/\p{Extended_Pictographic}/u);
		}
	} finally {
		server.close();
	}
});

test('Scenario: Feud played-with list hidden outside prep', async ({ page, request }, info) => {
	await calm(page);
	const server = await emptyServer(info, 'feud-hidden');
	try {
		const { crew, others, surveys } = await begin(page, request, server, [PARTY, GHOST], ['Extra']);
		await openFaceoff(page);
		await seedPlayed(request, surveys[0].id, [crew[0].id, others[0].id], server.origin);
		await page.reload();
		const hidden = async () => {
			const text = await page.locator('main').innerText();
			expect(text).not.toContain('Extra');
			expect(text).not.toContain('kennen sie');
			expect(text).not.toContain('gespielt mit');
		};

		await expect(page.getByRole('heading', { name: PARTY, exact: true })).toBeVisible();
		await hidden();
		await page.goto(`${server.origin}/spiele/family-feud/inhalte`);
		const next = page.getByRole('navigation', { name: 'Seiten', exact: true }).getByRole('button', { name: 'Weiter', exact: true });
		while (!(await page.getByText(PARTY, { exact: true }).count())) await next.click();
		await expect(page.getByText(PARTY).first()).toBeVisible();
		await hidden();
	} finally {
		server.close();
	}
});

const notice = (page: Page) => page.getByRole('alert').filter({ hasText: 'Spielstand' });

test('Scenario: Feud session resumes after reload', async ({ page, request }, info) => {
	await calm(page);
	const server = await emptyServer(info, 'feud-resume');
	try {
		const { surveys } = await begin(page, request, server, [PARTY, GHOST]);
		const tiles = board(surveys[0]);
		await toBoard(page);
		await pick(page, 1).click();
		await press(page, 'Fehler');
		const gained = String(tiles[0].points + tiles[1].points);
		await expect(pot(page)).toHaveText(gained);

		await page.reload();

		await expect(pods(page, 1)).toBeVisible();
		await expect(pot(page)).toHaveText(gained);
		for (const i of [0, 1]) await expect(tile(page, i)).toHaveAttribute('data-state', 'revealed');
		for (let i = 2; i < tiles.length; i++) await expect(tile(page, i)).toHaveAttribute('data-state', 'hidden');
		await expect(score(page, 0)).toHaveText('0');
		await expect(score(page, 1)).toHaveText('0');
		await expect(notice(page)).toHaveCount(0);
	} finally {
		server.close();
	}
});

test('Scenario: Feud game keeps its survey copy', async ({ page, request }, info) => {
	await calm(page);
	const server = await emptyServer(info, 'feud-copy-kept');
	try {
		const { surveys } = await begin(page, request, server, [PARTY, GHOST]);
		const [first, second] = surveys;
		await toBoard(page);
		await deleteSurvey(request, first.id, server.origin);
		const edit = await request.put(`${server.origin}/api/content/feud_surveys/${second.id}`, {
			headers: writeHeaders(server.origin),
			data: {
				question: GHOST,
				answers: [
					{ text: 'Pinguin', points: 60 },
					{ text: 'Bär', points: 20 },
					{ text: 'Wolf', points: 10 }
				]
			}
		});
		expect(edit.ok()).toBe(true);

		await page.reload();

		await expect(page.getByRole('heading', { name: PARTY, exact: true })).toBeVisible();
		const top = board(first)[0];
		await expect(tile(page, 0)).toContainText(top.text);
		await expect(tile(page, 0)).toContainText(String(top.points));
		for (let i = 1; i < board(first).length; i++) await pick(page, i).click();
		await press(page, 'Nächste Runde');
		await toBoard(page, 'Spielen', 'Team B');
		const lion = board(second)[0];
		await expect(page.getByRole('heading', { name: GHOST, exact: true })).toBeVisible();
		await expect(tile(page, 0)).toContainText(lion.text);
		await expect(tile(page, 0)).toContainText(String(lion.points));
		await expect(page.getByText('Pinguin')).toHaveCount(0);
	} finally {
		server.close();
	}
});

test('Scenario: Feud old or corrupt save discarded', async ({ page, request }, info) => {
	await calm(page);
	const server = await emptyServer(info, 'feud-discard');
	try {
		await begin(page, request, server, [PARTY, GHOST]);
		const raw = await page.evaluate(() => localStorage.getItem('arcade:session:family-feud')!);

		await page.evaluate(() => localStorage.setItem('arcade:session:family-feud', 'not json{'));
		await page.goto(`${server.origin}/spiele/family-feud/spielen`);
		await expect(notice(page)).toBeVisible();

		await page.evaluate((r) => localStorage.setItem('arcade:session:family-feud', r), raw.replace(/^\{"v":\d+/, '{"v":99'));
		await page.goto(`${server.origin}/spiele/family-feud/spielen`);
		await expect(notice(page)).toBeVisible();
	} finally {
		server.close();
	}
});

test('Scenario: Leaving Feud clears the session', async ({ page, request }, info) => {
	await calm(page);
	const server = await emptyServer(info, 'feud-leave');
	try {
		await begin(page, request, server, [PARTY, GHOST]);
		await openFaceoff(page);
		await expect(page.getByRole('heading', { name: PARTY, exact: true })).toBeVisible();

		await page.getByRole('button', { name: 'Spiel beenden' }).click();
		await page.getByRole('dialog').getByRole('button', { name: 'Beenden' }).click();
		await expect(page).toHaveURL(/\/spiele\/family-feud$/);

		await page.goto(`${server.origin}/spiele/family-feud`);
		await expect(page.getByRole('button', { name: 'Weiterspielen' })).toHaveCount(0);
		expect(await page.evaluate(() => localStorage.getItem('arcade:session:family-feud'))).toBeNull();
	} finally {
		server.close();
	}
});

