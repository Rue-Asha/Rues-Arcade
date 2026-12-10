import { existsSync, mkdirSync, statSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { test as base, expect, type Page, type Response, type TestInfo } from '@playwright/test';
import { assertPortFree, removeStaleDb, startServer, waitForHealthy, workerDb, workerPort } from '../scripts/e2e-server.ts';

type Server = { port: number; db: string; origin: string };

// the dev database as it is before any worker server boots (module load precedes the worker fixture)
const devDb = resolve(process.env.E2E_APP_DIR ?? '.', 'rues-arcade.db');
export const devDbBeforeBoot = existsSync(devDb) ? statSync(devDb).mtimeMs : null;
export const devDbNow = () => (existsSync(devDb) ? statSync(devDb).mtimeMs : null);

// Input that lands on the server-rendered page before hydration is silently lost, so every app page a test opens
// or reloads resolves only once the root layout has mounted. Pages a test opens itself go through here too.
export function hydrating(page: Page): Page {
	const goto = page.goto.bind(page);
	const reload = page.reload.bind(page);
	const hydrated = async (res: Response | null) => {
		if (res?.headers()['content-type']?.startsWith('text/html'))
			await page.locator('html[data-hydrated]').waitFor({ state: 'attached' });
		return res;
	};
	page.goto = async (...args) => hydrated(await goto(...args));
	page.reload = async (...args) => hydrated(await reload(...args));
	return page;
}

// what a page a test opens itself needs to match the project's device
export function device(info: TestInfo) {
	const { viewport, isMobile, hasTouch, extraHTTPHeaders } = info.project.use;
	return { viewport, isMobile, hasTouch, extraHTTPHeaders };
}

// Every worker serves its own built app on PORT + workerIndex (a replacement worker has a new index, so a new port)
// with its own database. E2E_APP_DIR points at an unpacked release tarball; the database stays in the repo's .e2e/.
export const test = base.extend<{}, { server: Server }>({
	server: [
		async ({}, use, workerInfo) => {
			const port = workerPort(Number(process.env.PORT ?? 4173), workerInfo.workerIndex);
			const db = resolve(workerDb('.e2e', port));
			await assertPortFree(port);
			removeStaleDb(db);
			const { proc, output } = startServer(port, db, process.env.E2E_APP_DIR);
			try {
				await waitForHealthy(`http://localhost:${port}/healthz`, {
					timeoutMs: 30_000,
					intervalMs: 100,
					output,
					exited: () => proc.exitCode !== null || proc.signalCode !== null,
					ready: () => output().includes('Listening on')
				});
				await use({ port, db, origin: `http://localhost:${port}` });
			} finally {
				proc.kill();
			}
		},
		{ scope: 'worker', auto: true, timeout: 60_000 }
	],
	baseURL: async ({ server }, use) => {
		await use(server.origin);
	},
	page: async ({ page }, use, testInfo) => {
		hydrating(page);
		const dir = process.env.E2E_COVERAGE;
		if (!dir) return use(page);
		await page.coverage.startJSCoverage({ resetOnNavigation: false });
		await use(page);
		const entries = await page.coverage.stopJSCoverage();
		mkdirSync(dir, { recursive: true });
		writeFileSync(join(dir, `${testInfo.testId}-${testInfo.project.name}.json`), JSON.stringify(entries));
	}
});

export { expect };
