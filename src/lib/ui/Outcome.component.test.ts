import { describe, expect, it } from 'vitest';
import { page } from 'vitest/browser';
import { render } from '#lib/testing/component.ts';
import Outcome from './Outcome.svelte';

const points = () => page.getByTestId('points');

describe('Outcome', () => {
	it('Scenario: Outcome counts up to +N', async () => {
		await render(Outcome, { verdict: 'Genau getroffen.', points: 50 });

		await expect.element(page.getByRole('heading', { name: 'Genau getroffen.', exact: true })).toBeVisible();
		expect(points().element().textContent).not.toBe('+50');
		await expect.poll(() => points().element().textContent, { timeout: 3000 }).toBe('+50');
	});
});
