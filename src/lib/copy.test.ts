import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parse } from 'svelte/compiler';
import ts from 'typescript';
import { describe, expect, it } from 'vitest';

const LOUD = /!|Spieleabend/;

// Every string the source can show: text and attribute text of a .svelte template, string literals of its scripts
// and of .ts files. Operators such as `!x`, `x!.y` and `!==` are code, not strings, so they never match.
function strings(file: string, source: string): string[] {
	const found: string[] = [];
	if (file.endsWith('.ts')) {
		const visit = (node: ts.Node) => {
			if (ts.isStringLiteralLike(node) || ts.isTemplateLiteralToken(node)) found.push(node.text);
			ts.forEachChild(node, visit);
		};
		visit(ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true));
		return found;
	}
	const { fragment, instance, module } = parse(source, { modern: true });
	const visit = (node: any) => {
		if (!node || typeof node !== 'object') return;
		if (node.type === 'Text') found.push(node.data);
		else if (node.type === 'Literal' && typeof node.value === 'string') found.push(node.value);
		else if (node.type === 'TemplateElement') found.push(node.value.cooked ?? '');
		for (const value of Object.values(node)) visit(value);
	};
	for (const root of [fragment, instance, module]) visit(root);
	return found;
}

function loud(file: string, source: string): string[] {
	return strings(file, source).filter((text) => LOUD.test(text));
}

const tree = (dir: string): string[] =>
	readdirSync(dir, { withFileTypes: true, recursive: true })
		.filter((e) => e.isFile() && /\.(svelte|ts)$/.test(e.name) && !/\.test\.ts$/.test(e.name))
		.map((e) => join(e.parentPath, e.name));

// the screens and registry entries that carry banners, tile pitches, the "Mehr zu" box, the Wavelength mode switch and
// the Koop game-over texts; Clocktower's in-game screens are not copy of this kind
const copy = [
	...['src/routes', 'src/lib/ui', 'src/lib/deco', 'src/lib/games/wavelength'].flatMap(tree),
	...tree('src/lib/games').filter((f) => /^src\/lib\/games\/(registry|[^/]+\/index)\.ts$/.test(f))
];

describe('neutral copy', () => {
	it('Scenario: New copy has no exclamation marks', () => {
		expect(copy.length).toBeGreaterThan(40);
		expect(copy.filter((f) => f.endsWith('index.ts')).length).toBeGreaterThanOrEqual(7);
		expect(copy.flatMap((file) => loud(file, readFileSync(file, 'utf8')).map((text) => `${file}: ${text}`))).toEqual([]);
	});

	it('finds a bang in markup, an attribute, a script string and a ts string, and ignores operators', () => {
		const svelte = `<script lang="ts">
	let a = $state<string | null>(null);
	const done = a!.length > 0 && a !== 'x';
	const title = 'Los geht\\'s!';
	const note = \`Weiter \${done}!\`;
</script>
{#if !done}<p aria-label="Hallo!">Spieleabend</p><b>Fertig!</b>{/if}`;
		expect(loud('Sample.svelte', svelte).sort()).toEqual(['!', "Los geht's!", 'Fertig!', 'Hallo!', 'Spieleabend'].sort());
		expect(loud('sample.ts', "export const pitch = 'Alle gewinnen!'; const x = a!.b !== c;")).toEqual(['Alle gewinnen!']);
		expect(loud('Plain.svelte', `<script lang="ts">let a: string | undefined; const b = a!.length !== 0;</script>{#if !b}<p>Ruhig</p>{/if}`)).toEqual([]);
	});
});
