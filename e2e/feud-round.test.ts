import type { APIRequestContext, Page } from '@playwright/test';
import { expect, test } from './fixtures.ts';
import { board } from '../src/lib/content/survey.ts';
import type { Survey } from '../src/lib/content/types.ts';
import { calm, chooseSurveys, emptyServer, live, openFaceoff, seedPlayers, seedSavedRoster, surveyByQuestion } from './helpers.ts';

const CREW = ['Alex', 'Bo', 'Cleo', 'Dani'];
const PARTY = 'Nenne etwas, das auf Partys immer ausgeht';
const GHOST = 'Was würdest du tun, wenn du einen Geist siehst?';

type Server = Awaited<ReturnType<typeof emptyServer>>;

// teams are dealt alternately: Team A = Alex, Cleo; Team B = Bo, Dani; round 1 names Alex and Bo
async function begin(page: Page, request: APIRequestContext, server: Server) {
	const crew = await seedPlayers(request, server.origin, CREW);
	const surveys: Survey[] = [];
	for (const q of [PARTY, GHOST]) surveys.push(await surveyByQuestion(request, q, server.origin));
	await page.goto(`${server.origin}/`);
	await seedSavedRoster(page, crew);
	await page.goto(`${server.origin}/spiele/family-feud/lobby`);
	await page.getByRole('button', { name: '2', exact: true }).click();
	await page.getByRole('button', { name: 'Weiter' }).click();
	await expect(page.getByRole('heading', { name: 'Umfragen', exact: true })).toBeVisible();
	await chooseSurveys(page, surveys.map((s) => s.id));
	await page.getByRole('button', { name: 'Start', exact: true }).click();
	await page.waitForURL('**/spielen');
	return surveys;
}

test.beforeEach(async ({ page }) => {
	await calm(page);
});

test('Scenario: Feud result uses the Outcome', async ({ page, request }, info) => {
	const server = await emptyServer(info, 'round-outcome');
	try {
		const [first] = await begin(page, request, server);
		await openFaceoff(page);
		await live(page).locator('[data-tile="0"] button').click();
		await live(page).getByRole('button', { name: 'Spielen', exact: true }).click();
		for (let i = 0; i < 3; i++) await live(page).getByRole('button', { name: 'Fehler', exact: true }).click();
		await live(page).getByRole('button', { name: 'Weiter', exact: true }).click();
		const gain = board(first)[0].points;
		await live(page).getByRole('button', { name: 'Nicht auf der Tafel', exact: true }).click();
		await expect(live(page).getByTestId('points')).toHaveText(`+${gain}`);
		await expect(live(page).locator('h2[data-testid="verdict"]')).toHaveText('Topf gesichert');
		await expect(live(page).locator('[data-state="muted"]')).not.toHaveCount(0);
	} finally {
		server.close();
	}
});
