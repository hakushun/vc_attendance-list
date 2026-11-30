import { renderToStaticMarkup } from 'react-dom/server';
import { Modal } from '..';

const render = (isOpen: boolean) =>
  renderToStaticMarkup(
    <Modal isOpen={isOpen} labelledBy="modal-title" handleClose={() => {}}>
      <h3 id="modal-title">タイトル</h3>
      <p>本文</p>
    </Modal>,
  );

describe('Modal', () => {
  it('ネイティブの dialog として描画され、見出しを名前として参照する', () => {
    expect(render(true)).toMatch(/^<dialog[^>]*aria-labelledby="modal-title"/);
  });
  it('role="dialog" や aria-modal を自前で付けない（showModal() がその意味を与えるため）', () => {
    const html = render(true);
    expect(html).not.toContain('role="dialog"');
    expect(html).not.toContain('aria-modal');
  });
  it('開いている間は中身と「閉じる」ボタンを描画する', () => {
    const html = render(true);
    expect(html).toContain('本文');
    expect(html).toContain('aria-label="閉じる"');
  });
  it('閉じている間は dialog だけを残し、中身は描画しない', () => {
    const html = render(false);
    expect(html).toMatch(/^<dialog[^>]*><\/dialog>$/);
  });
  it('開いた状態の open 属性は付けない（showModal() で開かないと背景が操作できてしまうため）', () => {
    expect(render(true)).not.toMatch(/<dialog[^>]*\sopen/);
  });
});
