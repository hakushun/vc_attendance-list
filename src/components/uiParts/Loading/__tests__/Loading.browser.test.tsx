import { commands, server } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { Loading } from '..';

const spinner = () => document.querySelector('progress')!;

describe('Loading（実ブラウザ）', () => {
  afterEach(async () => {
    await commands.emulateMedia({ reducedMotion: null, forcedColors: null });
  });

  it('通常は 1 秒で 1 回転する', async () => {
    await render(<Loading />);
    const style = getComputedStyle(spinner());
    expect(style.animationName).not.toBe('none');
    expect(style.animationDuration).toBe('1s');
  });

  it('視差効果を減らす設定では、止まらずにゆっくり回る', async () => {
    await commands.emulateMedia({ reducedMotion: 'reduce' });
    await render(<Loading />);
    const style = getComputedStyle(spinner());
    expect(style.animationName).not.toBe('none');
    expect(style.animationDuration).toBe('6s');
  });

  // WebKit（Safari）には強制カラーモードも forced-color-adjust も無い
  it.skipIf(server.browser === 'webkit')(
    '強制カラーモードでも、システムカラーで描かれて見える',
    async () => {
      await commands.emulateMedia({ forcedColors: 'active' });
      await render(<Loading />);
      const style = getComputedStyle(spinner());
      expect(matchMedia('(forced-colors: active)').matches).toBe(true);
      // 強制カラーモードはグラデーションを消すため、forced-color-adjust: none で残している
      expect(style.forcedColorAdjust).toBe('none');
      expect(style.backgroundImage).toContain('conic-gradient');
      expect(style.getPropertyValue('--spinner-color').trim()).toBe('CanvasText');
      const rect = spinner().getBoundingClientRect();
      expect(rect.width).toBeGreaterThan(0);
      expect(rect.height).toBeGreaterThan(0);
    },
  );
});
