import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { beforeAll, describe, expect, test } from 'vitest';

type Listed = { title: string; file: string; project: string };

let listed: Listed[] = [];
let nightlyOnly: Listed[] = [];
let nightlyExcluded: Listed[] = [];
let smokeOnly: Listed[] = [];

// each list spawns playwright, which is slow on a cold runner
const SPAWN_TIMEOUT = 120_000;

function list(...args: string[]): Listed[] {
	// --pass-with-no-tests: a grep that matches nothing lists nothing instead of failing the spawn
	const out = execFileSync('node_modules/.bin/playwright', ['test', '--list', '--reporter=json', '--pass-with-no-tests', ...args], {
		encoding: 'utf8',
		maxBuffer: 64 * 1024 * 1024
	});
	const found: Listed[] = [];
	const walk = (suite: { suites?: unknown[]; specs?: { title: string; file: string; tests: { projectName: string }[] }[] }) => {
		for (const spec of suite.specs ?? [])
			for (const t of spec.tests) found.push({ title: spec.title, file: spec.file, project: t.projectName });
		for (const s of suite.suites ?? []) walk(s as typeof suite);
	};
	walk(JSON.parse(out));
	return found;
}

beforeAll(() => {
	listed = list();
	nightlyOnly = list('--grep', '@nightly');
	nightlyExcluded = list('--grep-invert', '@nightly');
	smokeOnly = list('--grep', '@smoke');
}, SPAWN_TIMEOUT * 4);

const key = (t: Listed) => `${t.file} › ${t.title}`;
const projectsOf = (t: Listed) => listed.filter((o) => key(o) === key(t)).map((o) => o.project).sort();

// Static rules read test sources: each takes a file's text and returns the titles of the tests that break it. A
// test's body runs from its title to the `});` at its own indentation, so code between tests belongs to none.
function testsIn(source: string): { title: string; body: string }[] {
	const lines = source.split('\n');
	return lines.flatMap((line, i) => {
		const m = line.match(/^([ \t]*)test(?:\.(?:only|skip|fixme|fail|slow))?\(\s*(['"`])((?:\\.|(?!\2).)*)\2/);
		if (!m) return [];
		const end = lines.findIndex((l, j) => j > i && l.startsWith(`${m[1]}})`));
		return [{ title: m[3], body: lines.slice(i, end < 0 ? undefined : end + 1).join('\n') }];
	});
}

const phoneDependent = /\bisMobile\b|\bhasTouch\b|project\.name|projectName/;

// top-level functions and consts of the file that read the project themselves, so a test calling one depends on it too
function projectHelpers(source: string): string[] {
	const chunks = source.split(/\n(?=[^\s})\]])/);
	return chunks.flatMap((chunk) => {
		const name = chunk.match(/^(?:export )?(?:(?:async )?function\*? (\w+)|const (\w+)\s*=)/);
		return name && phoneDependent.test(chunk) ? [name[1] ?? name[2]] : [];
	});
}

function untaggedPhoneDependent(source: string): string[] {
	const helpers = projectHelpers(source);
	const dependent = (body: string) => phoneDependent.test(body) || helpers.some((h) => new RegExp(`\\b${h}\\(`).test(body));
	return testsIn(source)
		.filter((t) => dependent(t.body) && !/@phone\b|@both\b/.test(t.title))
		.map((t) => t.title);
}

function phoneAndBoth(source: string): string[] {
	return testsIn(source)
		.filter((t) => /@phone\b/.test(t.title) && /@both\b/.test(t.title))
		.map((t) => t.title);
}

function smokeAndNightly(source: string): string[] {
	return testsIn(source)
		.filter((t) => /@smoke\b/.test(t.title) && /@nightly\b/.test(t.title))
		.map((t) => t.title);
}

// the entries of a list literal at its top level: `[[320, 640], [390, 844]]` has two, `[PHONE, TABLET, DESKTOP]` three
function entries(list: string): number {
	let depth = 0;
	let commas = 0;
	for (const ch of list) {
		if ('[{('.includes(ch)) depth++;
		else if (')}]'.includes(ch)) depth--;
		else if (ch === ',' && depth === 1) commas++;
	}
	return /^\[\s*\]$/.test(list) ? 0 : commas + 1;
}

// a test that sets viewport sizes inside a loop over four or more sizes: a literal list or a list declared in the file
function sizeMatrixWithoutNightly(source: string): string[] {
	return testsIn(source)
		.filter((t) => !/@nightly\b/.test(t.title) && /setViewportSize/.test(t.body))
		.filter((t) =>
			[...t.body.matchAll(/for \(const [^\n]*? of ([^\n]*?)\)(?: \{)?$/gm)].some(([, of]) => {
				const list = of.replace(/ as const$/, '');
				if (list.startsWith('[')) return entries(list) >= 4;
				const declared = source.match(new RegExp(`const ${list}\\s*(?::[^=\\n]+)?=\\s*(\\[[^\\n]*\\])`))?.[1];
				return !!declared && entries(declared) >= 4;
			})
		)
		.map((t) => t.title);
}

// design.md → Contracts → Smoke list, titles without their tags
const SMOKE = [
	'Scenario: Full Clocktower game',
	'Scenario: Full Codes game',
	'Scenario: Full Duck game',
	'Scenario: Full Feud game',
	'Scenario: Full Imposter round',
	'Scenario: Full Most Likely team game',
	'Scenario: Full Wavelength game',
	'Scenario: Tiles for registered games',
	'Scenario: Roster survives reload',
	'Scenario: Players API round trip on the server',
	'Scenario: Add, edit and delete an entry',
	'Scenario: Healthy server',
	'Scenario: Server starts from any working directory'
];
const FULL = SMOKE.filter((t) => t.startsWith('Scenario: Full '));

const bare = (title: string) => title.replace(/(?:\s+@\w+)+$/, '');

// smoke-list tests that are missing from the titles or carry no @smoke
function missingSmoke(titles: string[], smoke = SMOKE): string[] {
	return smoke.filter((want) => !titles.some((t) => bare(t) === want && /@smoke\b/.test(t)));
}

const projectSkip = /\b(?:test|info|testInfo)\.(?:skip|fixme)\([^\n]*project/;

function projectSkips(source: string): string[] {
	return source
		.split('\n')
		.map((line, i) => [line, i + 1] as const)
		.filter(([line]) => projectSkip.test(line))
		.map(([line, n]) => `${n}: ${line.trim()}`);
}

function sources(dir: string): { file: string; source: string }[] {
	return readdirSync(dir, { withFileTypes: true }).flatMap((d) =>
		d.isDirectory()
			? sources(join(dir, d.name))
			: d.name.endsWith('.ts')
				? [{ file: join(dir, d.name), source: readFileSync(join(dir, d.name), 'utf8') }]
				: []
	);
}

const e2eTests = () => sources('e2e').filter((s) => s.file.endsWith('.test.ts'));

describe('project routing', () => {
	test('Scenario: Untagged tests run on desktop only', () => {
		const untagged = listed.filter((t) => !/@phone\b|@both\b/.test(t.title));

		expect(untagged.length).toBeGreaterThan(0);
		for (const t of untagged) expect(projectsOf(t), key(t)).toEqual(['desktop']);
	});

	test('Scenario: Phone tests run on the phone only', () => {
		const tagged = listed.filter((t) => /@phone\b/.test(t.title));

		expect(tagged.length).toBeGreaterThan(0);
		for (const t of tagged) expect(projectsOf(t), key(t)).toEqual(['phone']);
	});

	test('Scenario: Tests tagged both run in both projects', () => {
		const both = listed.filter((t) => /@both\b/.test(t.title));

		expect(both.length).toBeGreaterThan(0);
		for (const t of both) expect(projectsOf(t), key(t)).toEqual(['desktop', 'phone']);
	});
});

describe('tag guards', () => {
	test('Scenario: A phone-dependent test without a tag fails the guard', () => {
		const bad = `test('Scenario: Board', async ({ page }, info) => {\n\tif (info.project.name === 'phone') await check();\n});\n`;
		const touch = `test('Scenario: Touch', async ({ browser }, info) => {\n\tconst { isMobile } = info.project.use;\n});\n`;
		const good = bad.replace('Board', 'Board @both');

		expect(untaggedPhoneDependent(bad)).toEqual(['Scenario: Board']);
		expect(untaggedPhoneDependent(touch)).toEqual(['Scenario: Touch']);
		expect(untaggedPhoneDependent(good)).toEqual([]);
		expect(untaggedPhoneDependent(bad.replace('Board', 'Board @phone'))).toEqual([]);
		const helper = `async function press(page: Page, info: TestInfo) {\n\tif (info.project.name === 'phone') await page.touchscreen.tap(1, 1);\n}\n\ntest('Scenario: Plain', async ({ page }) => {\n\tawait page.goto('/');\n});\n\ntest('Scenario: Pressed', async ({ page }, info) => {\n\tawait press(page, info);\n});\n`;
		expect(untaggedPhoneDependent(helper)).toEqual(['Scenario: Pressed']);
		for (const { file, source } of e2eTests()) expect(untaggedPhoneDependent(source), file).toEqual([]);
	});

	test('Scenario: A test tagged phone and both fails the guard', () => {
		const bad = `test('Scenario: Twice @phone @both', async () => {});\ntest('Scenario: Fine @both', async () => {});\n`;

		expect(phoneAndBoth(bad)).toEqual(['Scenario: Twice @phone @both']);
		for (const { file, source } of e2eTests()) expect(phoneAndBoth(source), file).toEqual([]);
	});

	test('Scenario: No runtime project skips remain', () => {
		const bad = `test('Scenario: Wide', async ({ page }, info) => {\n\ttest.skip(info.project.name !== 'desktop', 'resizes the window');\n});\n`;
		const viaInfo = `test('Scenario: Narrow', async ({ page }) => {\n\ttest.skip(test.info().project.name !== 'phone', 'phone layout');\n});\n`;

		expect(projectSkips(bad)).toEqual([`2: test.skip(info.project.name !== 'desktop', 'resizes the window');`]);
		expect(projectSkips(viaInfo)).toHaveLength(1);
		expect(projectSkips(`test.skip(!process.env.CI, 'needs CI');\n`)).toEqual([]);
		for (const { file, source } of sources('e2e')) expect(projectSkips(source), file).toEqual([]);
	});
});

describe('tiers', () => {
	test('Scenario: Critical journeys are tagged smoke', () => {
		const smoke = [...new Set(smokeOnly.map((t) => bare(t.title)))].sort();

		expect(smoke).toEqual([...SMOKE].sort());
		for (const title of FULL) expect(projectsOf(listed.find((t) => bare(t.title) === title)!), title).toEqual(['desktop', 'phone']);
	});

	test('Scenario: A critical journey without smoke fails the guard', () => {
		const smoke = ['Scenario: Full Duck game', 'Scenario: Healthy server', 'Scenario: Roster survives reload'];
		const titles = ['Scenario: Full Duck game @smoke @both', 'Scenario: Healthy server', 'Scenario: Something else @smoke'];

		expect(missingSmoke(titles, smoke)).toEqual(['Scenario: Healthy server', 'Scenario: Roster survives reload']);
		expect(missingSmoke(listed.map((t) => t.title))).toEqual([]);
	});

	test('Scenario: A test tagged smoke and nightly fails the guard', () => {
		const bad = `test('Scenario: Both @smoke @nightly', async () => {});\ntest('Scenario: Fine @nightly', async () => {});\n`;

		expect(smokeAndNightly(bad)).toEqual(['Scenario: Both @smoke @nightly']);
		for (const { file, source } of e2eTests()) expect(smokeAndNightly(source), file).toEqual([]);
	});

	test('Scenario: A size matrix without nightly fails the guard', () => {
		const bad = `test('Scenario: Widths', async ({ page }) => {\n\tfor (const [width, height] of [[320, 640], [390, 844], [768, 1024], [1280, 800]]) {\n\t\tawait page.setViewportSize({ width, height });\n\t}\n});\n`;
		const two = bad.replace(', [768, 1024], [1280, 800]', '');
		const named = `const SIZES = [PHONE, TABLET, LAPTOP, DESKTOP];\n\ntest('Scenario: Named', async ({ page }) => {\n\tfor (const size of SIZES) {\n\t\tawait page.setViewportSize(size);\n\t}\n});\n`;
		const objects = `test('Scenario: Objects', async ({ page }) => {\n\tfor (const size of [{ width: 320, height: 640 }, { width: 390, height: 844 }, { width: 768, height: 1024 }, { width: 1280, height: 800 }]) {\n\t\tawait page.setViewportSize(size);\n\t}\n});\n`;

		expect(sizeMatrixWithoutNightly(bad)).toEqual(['Scenario: Widths']);
		expect(sizeMatrixWithoutNightly(bad.replace('Widths', 'Widths @nightly'))).toEqual([]);
		expect(sizeMatrixWithoutNightly(two)).toEqual([]);
		expect(sizeMatrixWithoutNightly(named)).toEqual(['Scenario: Named']);
		expect(sizeMatrixWithoutNightly(named.replace('LAPTOP, ', ''))).toEqual([]);
		expect(sizeMatrixWithoutNightly(objects)).toEqual(['Scenario: Objects']);
		for (const { file, source } of e2eTests()) expect(sizeMatrixWithoutNightly(source), file).toEqual([]);
	});

	test('Scenario: Long matrix tests are tagged nightly', () => {
		const matrices = e2eTests().flatMap(({ file, source }) =>
			sizeMatrixWithoutNightly(source.replace(/@nightly\b/g, '')).map((title) => `${file.replace(/^e2e\//, '')} › ${bare(title.trim())}`)
		);
		const keyOf = (t: Listed) => `${t.file} › ${bare(t.title)}`;
		const nightly = new Set(nightlyOnly.map(keyOf));
		const regular = new Set(nightlyExcluded.map(keyOf));

		for (const m of matrices) {
			expect(nightly.has(m), m).toBe(true);
			expect(regular.has(m), m).toBe(false);
		}
		for (const title of SMOKE) {
			expect([...regular].some((k) => k.endsWith(` › ${title}`)), title).toBe(true);
			expect([...nightly].some((k) => k.endsWith(` › ${title}`)), title).toBe(false);
		}
		expect(nightlyExcluded.filter((t) => /@nightly\b/.test(t.title))).toEqual([]);
	});
});
