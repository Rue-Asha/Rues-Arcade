import { createRawSnippet } from 'svelte';
import { describe, expect, it, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from '#lib/testing/component.ts';
import HoldToView from './HoldToView.svelte';

const children = createRawSnippet(() => ({ render: () => '<p data-testid="secret">Die Frage</p>' }));

const control = () => page.getByRole('button', { name: 'Gedrückt halten', exact: true });
const secret = () => page.getByTestId('secret');

function show(options: { corner?: boolean } = {}) {
	const onrelease = vi.fn();
	return { onrelease, mounted: render(HoldToView, { label: 'Gedrückt halten', onrelease, children, ...options }) };
}

describe('HoldToView', () => {
	it('the content is covered until the control is held and covered again on release', async () => {
		const { onrelease } = show();
		await expect.element(page.getByText('Verdeckt')).toBeVisible();
		await expect.element(secret()).not.toBeInTheDocument();

		control().element().focus();
		await userEvent.keyboard('{Space>}');
		await expect.element(secret()).toBeVisible();
		await expect.element(page.getByText('Verdeckt')).not.toBeInTheDocument();
		expect(onrelease).not.toHaveBeenCalled();
		await userEvent.keyboard('{/Space}');

		await expect.element(secret()).not.toBeInTheDocument();
		await expect.element(page.getByText('Verdeckt')).toBeVisible();
		expect(onrelease).toHaveBeenCalledOnce();
	});

	it('a pressed pointer holds it open until the pointer is released', async () => {
		const { onrelease } = show();

		const held = (async () => await userEvent.click(control(), { delay: 2500 }))();
		await expect.element(secret()).toBeVisible();
		await held;

		await expect.element(secret()).not.toBeInTheDocument();
		expect(onrelease).toHaveBeenCalledOnce();
	});

	it('Enter holds like Space, and leaving the control releases it', async () => {
		const { onrelease } = show();

		control().element().focus();
		await userEvent.keyboard('{Enter>}');
		await expect.element(secret()).toBeVisible();
		await userEvent.tab();

		await expect.element(secret()).not.toBeInTheDocument();
		expect(onrelease).toHaveBeenCalledOnce();
	});

	it('a corner control shows nothing in place and floats its content while held', async () => {
		const { onrelease } = show({ corner: true });
		await expect.element(page.getByText('Verdeckt')).not.toBeInTheDocument();
		await expect.element(secret()).not.toBeInTheDocument();

		control().element().focus();
		await userEvent.keyboard('{Space>}');
		await expect.element(secret()).toBeVisible();
		await userEvent.keyboard('{/Space}');

		await expect.element(secret()).not.toBeInTheDocument();
		expect(onrelease).toHaveBeenCalledOnce();
	});
});
