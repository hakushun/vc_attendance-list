import { server, userEvent } from 'vitest/browser';

// macOS の WebKit は Safari と同じく、初期設定では Tab でテキスト欄以外（ボタンやラジオ）に止まらない。
// CI（Linux）の WebKit は止まるため、Tab の順を確かめるテストは Mac の WebKit でだけ飛ばす。
// Option + Tab で代用しないのは、macOS の Safari の操作で、Linux の WebKit で同じように効くとは限らないため
export const tabSkipsButtons = server.browser === 'webkit' && server.platform === 'darwin';

type TabKey = '{Tab}' | '{Shift>}{Tab}{/Shift}';

// Tab を押すたびにフォーカスした要素を記録する。テストは iframe の中で動くため、端の要素から Tab を押すと
// iframe の外（Vitest の画面）に出ることがある。その間は document.activeElement が body になるので記録しない
export const focusedWhileTabbing = async (key: TabKey, times: number): Promise<Element[]> => {
  const focused: Element[] = [];
  for (let i = 0; i < times; i++) {
    await userEvent.keyboard(key);
    const active = document.activeElement;
    if (active && active !== document.body) focused.push(active);
  }
  return focused;
};

// 何かが「起きない」ことを確かめるときに、イベントの処理と描画が一巡するのを待つ
export const waitForNextFrame = () =>
  new Promise<void>((resolve) => {
    setTimeout(() => requestAnimationFrame(() => resolve()), 0);
  });
