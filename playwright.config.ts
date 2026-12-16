import { defineConfig } from '@playwright/test';

export default defineConfig({
	use: { browserName: 'chromium' },
	webServer: { command: 'pnpm build && pnpm preview', port: 4173 },
	testMatch: '**/*.e2e.{ts,js}'
});
