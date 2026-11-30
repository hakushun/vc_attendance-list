import { renderToStaticMarkup } from 'react-dom/server';
import { CloseButton } from '..';

describe('CloseButton', () => {
  const html = renderToStaticMarkup(<CloseButton handleToggle={() => {}} />);

  it('支援技術に「閉じる」ボタンとして伝わる', () => {
    expect(html).toMatch(/<button[^>]*aria-label="閉じる"/);
  });
  it('アイコンの SVG は読み上げの対象にならない', () => {
    expect(html).toMatch(/<svg[^>]*aria-hidden="true"/);
  });
});
