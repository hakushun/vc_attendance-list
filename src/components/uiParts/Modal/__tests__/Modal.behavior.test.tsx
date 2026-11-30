// @vitest-environment jsdom
import { act } from 'react';
import type { Root } from 'react-dom/client';
import { createRoot } from 'react-dom/client';
import { Modal } from '..';

// jsdom は showModal() / close() を実装していないため、open 属性の付け外しだけを行う代わりの実装を入れる。
// close イベントは実際のブラウザでは非同期に届くので、テストの中で好きなタイミングで発火させる
const showModal = vi.fn(function (this: HTMLDialogElement) {
  this.setAttribute('open', '');
});
const close = vi.fn(function (this: HTMLDialogElement) {
  this.removeAttribute('open');
});

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe('Modal の開閉', () => {
  let container: HTMLDivElement;
  let root: Root;
  const handleClose = vi.fn();

  const render = (isOpen: boolean) => {
    act(() => {
      root.render(
        <Modal isOpen={isOpen} labelledBy="modal-title" handleClose={handleClose}>
          <h3 id="modal-title">タイトル</h3>
        </Modal>,
      );
    });
  };
  const getDialog = () => container.querySelector('dialog')!;
  const fireClose = () => {
    act(() => {
      getDialog().dispatchEvent(new Event('close'));
    });
  };

  beforeEach(() => {
    HTMLDialogElement.prototype.showModal = showModal;
    HTMLDialogElement.prototype.close = close;
    document.body.innerHTML = '<main id="main" tabindex="-1"></main>';
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    vi.clearAllMocks();
  });

  it('開いた状態になると showModal() でモーダルとして開く', () => {
    render(false);
    expect(showModal).not.toHaveBeenCalled();

    render(true);
    expect(showModal).toHaveBeenCalledTimes(1);
    expect(getDialog().open).toBe(true);
  });

  it('開いた状態でマウントしても showModal() で開く', () => {
    render(true);
    expect(showModal).toHaveBeenCalledTimes(1);
  });

  it('閉じた状態になると close() で閉じる（ブラウザがフォーカスを元の要素へ戻せるように）', () => {
    render(true);
    render(false);
    expect(close).toHaveBeenCalledTimes(1);
    expect(getDialog().open).toBe(false);
  });

  it('Esc などブラウザ側で閉じられたら、閉じたことを呼び出し側に伝える', () => {
    render(true);
    getDialog().removeAttribute('open');
    fireClose();
    expect(handleClose).toHaveBeenCalledTimes(1);
  });

  it('close イベントが届くまでの間に開き直していたら、閉じたことを伝えない', () => {
    render(true);
    render(false);
    render(true);
    fireClose();
    expect(handleClose).not.toHaveBeenCalled();
    expect(getDialog().open).toBe(true);
  });

  it('閉じたときにフォーカスの戻り先が無く body にある場合は、main にフォーカスを移す', () => {
    render(true);
    render(false);
    (document.activeElement as HTMLElement | null)?.blur();
    fireClose();
    expect(document.activeElement).toBe(document.getElementById('main'));
  });

  it('閉じたときにフォーカスが dialog の中に残っている場合（WebKit で戻り先が無いとき）も、main にフォーカスを移す', () => {
    render(true);
    getDialog().querySelector<HTMLButtonElement>('button[aria-label="閉じる"]')!.focus();
    getDialog().removeAttribute('open');
    fireClose();
    expect(document.activeElement).toBe(document.getElementById('main'));
  });

  it('閉じたときにフォーカスの戻り先がある場合は、そこから動かさない', () => {
    const opener = document.createElement('button');
    document.body.appendChild(opener);
    render(true);
    render(false);
    opener.focus();
    fireClose();
    expect(document.activeElement).toBe(opener);
  });
});
