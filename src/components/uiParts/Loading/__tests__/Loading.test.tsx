import { renderToStaticMarkup } from 'react-dom/server';
import { Loading } from '..';

describe('Loading', () => {
  const html = renderToStaticMarkup(<Loading />);

  it('支援技術に「読み込み中」の進捗表示として伝わる', () => {
    expect(html).toMatch(/^<progress[^>]*aria-label="読み込み中"/);
  });
  it('進み具合の分からない処理中（indeterminate）として表示するため、value を持たない', () => {
    expect(html).not.toMatch(/\svalue=/);
  });
});
