import { expect, test } from '@playwright/test';
import { allRoutes } from './routes';

for (const width of [320, 375, 390]) {
  test.describe(`sem rolagem horizontal a ${width}px`, () => {
    test.use({ viewport: { width, height: 740 } });
    for (const route of allRoutes()) {
      test(route, async ({ page }) => {
        await page.goto(route);
        await page.waitForLoadState('load');
        const { scroll, inner } = await page.evaluate(() => ({
          scroll: document.documentElement.scrollWidth,
          inner: window.innerWidth,
        }));
        expect(scroll).toBeLessThanOrEqual(inner);
      });
    }
  });
}
