import { defineConfig } from '@playwright/test';

export default defineConfig({
	// Requests of a service worker can't be intercepted. The test for offline use allows it.
	use: { browserName: 'chromium', serviceWorkers: 'block' },
	webServer: { command: 'pnpm build && pnpm preview', port: 4173 },
	testMatch: '**/*.e2e.{ts,js}'
});
