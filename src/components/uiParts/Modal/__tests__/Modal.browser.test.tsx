import { useEffect, useState } from 'react';
import { flushSync } from 'react-dom';
import { page, server, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import {
  focusedWhileTabbing,
  tabSkipsButtons,
  waitForNextFrame,
} from '../../../../testUtils/browser';
import { Modal } from '..';

type HarnessProps = {
  showOpener?: boolean;
  handleClose?: () => void;
  setOpenRef?: { current: ((_isOpen: boolean) => void) | null };
};

// アプリの Layout と同じく main にフォーカスできるようにし、モーダルの外にも操作できる部品を置く
const Harness = ({ showOpener = true, handleClose = () => {}, setOpenRef }: HarnessProps) => {
  const [isOpen, setOpen] = useState(false);
  // テストの側から同じタスクの中で開閉を切り替えるために、状態の更新関数を渡す
  useEffect(() => {
    if (setOpenRef) setOpenRef.current = setOpen;
  }, [setOpenRef]);
  return (
    <main id="main" tabIndex={-1}>
      <button type="button">外側の前のボタン</button>
      {showOpener && (
        <button type="button" onClick={() => setOpen(true)}>
          開く
        </button>
      )}
      <Modal
        isOpen={isOpen}
        labelledBy="modal-title"
        handleClose={() => {
          setOpen(false);
          handleClose();
        }}>
        <h3 id="modal-title">タイトル</h3>
        <input aria-label="入力欄" />
        <button type="button">保存</button>
      </Modal>
      <button type="button">外側の後ろのボタン</button>
    </main>
  );
};

const getDialog = () => document.querySelector('dialog')!;
const isInsideDialog = (element: Element) => getDialog().contains(element);
// dialog 自体にフォーカスが移ることがある（WebKit）。中の部品の巡回を確かめるため、名前を数えるときは除く
const namesOf = (elements: Element[]) =>
  new Set(
    elements
      .filter((element) => element !== getDialog())
      .map((element) => element.getAttribute('aria-label') ?? element.textContent),
  );
const nextClose = () =>
  new Promise<void>((resolve) => {
    getDialog().addEventListener('close', () => resolve(), { once: true });
  });

// クリックで開くと、Safari（と macOS の WebKit）はボタンにフォーカスを移さず、閉じたときの戻り先を確かめられない。
// キーボードで開き、開く前のフォーカスの位置をはっきりさせる
const openModal = async () => {
  page.getByRole('button', { name: '開く' }).element().focus();
  await userEvent.keyboard('{Enter}');
  await expect.poll(() => getDialog().open).toBe(true);
};

describe('Modal（実ブラウザ）', () => {
  beforeEach(async () => {
    await page.viewport(1280, 800);
  });

  it.skipIf(tabSkipsButtons)('Tab でフォーカスがモーダルの中だけを巡回する', async () => {
    await render(<Harness />);
    await openModal();

    const focused = await focusedWhileTabbing('{Tab}', 8);
    expect(focused.every(isInsideDialog)).toBe(true);
    expect(namesOf(focused)).toEqual(new Set(['入力欄', '保存', '閉じる']));
  });

  // 先頭から Shift+Tab で iframe の外に出たあと戻ってくる位置はブラウザごとに違うため、
  // 最後の部品から始めて逆順にたどれることを確かめる
  it.skipIf(tabSkipsButtons)('Shift+Tab でフォーカスがモーダルの中だけを巡回する', async () => {
    await render(<Harness />);
    await openModal();
    page.getByRole('button', { name: '閉じる' }).element().focus();

    const focused = await focusedWhileTabbing('{Shift>}{Tab}{/Shift}', 8);
    expect(focused.every(isInsideDialog)).toBe(true);
    // 閉じるボタンは開始位置で、一周して戻ってくるかはブラウザごとに違うため問わない
    expect([...namesOf(focused)]).toEqual(expect.arrayContaining(['入力欄', '保存']));
  });

  it('開いた状態でマウントしても、モーダルとして開く', async () => {
    await render(
      <Modal isOpen labelledBy="modal-title" handleClose={() => {}}>
        <h3 id="modal-title">タイトル</h3>
      </Modal>,
    );
    await expect.poll(() => getDialog().matches(':modal')).toBe(true);
  });

  it('Esc で閉じ、閉じたことを呼び出し側に伝える', async () => {
    const handleClose = vi.fn();
    await render(<Harness handleClose={handleClose} />);
    await openModal();

    await userEvent.keyboard('{Escape}');
    await expect.poll(() => getDialog().open).toBe(false);
    // close イベントは閉じたあと別のタスクで届くため、open が false になった時点ではまだ伝わっていないことがある
    await expect.poll(() => handleClose.mock.calls.length).toBe(1);
  });

  it.each([
    ['Esc', () => userEvent.keyboard('{Escape}')],
    ['閉じるボタン', () => userEvent.click(page.getByRole('button', { name: '閉じる' }))],
  ])('%s で閉じると、フォーカスが開く前のボタンに戻る', async (_, close) => {
    await render(<Harness />);
    await openModal();

    await close();
    await expect.poll(() => getDialog().open).toBe(false);
    await expect.element(page.getByRole('button', { name: '開く' })).toHaveFocus();
  });

  it('キーボードで開いて Esc で閉じると、開く前のボタンにフォーカスリングが出る', async () => {
    await render(<Harness />);
    await openModal();

    await userEvent.keyboard('{Escape}');
    const opener = page.getByRole('button', { name: '開く' }).element();
    await expect.poll(() => document.activeElement).toBe(opener);
    expect(opener.matches(':focus-visible')).toBe(true);
    expect(getComputedStyle(opener).outlineStyle).not.toBe('none');
  });

  // Safari（と macOS の WebKit）はクリックしたボタンにフォーカスを移さないため、マウスの経路は WebKit では確かめない
  it.skipIf(server.browser === 'webkit')(
    'マウスで開いて閉じるボタンで閉じたあと Tab を押すと、開く前のボタンの次の要素にフォーカスが移る',
    async () => {
      await render(<Harness />);
      await userEvent.click(page.getByRole('button', { name: '開く' }));
      await expect.poll(() => getDialog().open).toBe(true);

      await userEvent.click(page.getByRole('button', { name: '閉じる' }));
      await expect.poll(() => getDialog().open).toBe(false);
      await userEvent.keyboard('{Tab}');
      await expect.element(page.getByRole('button', { name: '外側の後ろのボタン' })).toHaveFocus();
    },
  );

  it('開く前のボタンが無くなっていたら、閉じたときに main にフォーカスを移す', async () => {
    const screen = await render(<Harness />);
    await openModal();
    await screen.rerender(<Harness showOpener={false} />);

    await userEvent.keyboard('{Escape}');
    await expect.poll(() => document.activeElement?.id).toBe('main');
  });

  it.skipIf(tabSkipsButtons)(
    '開く前のボタンが無くなっていたら、閉じたあとの Tab で main の先頭の操作できる要素に移る',
    async () => {
      const screen = await render(<Harness />);
      await openModal();
      await screen.rerender(<Harness showOpener={false} />);

      await userEvent.keyboard('{Escape}');
      await expect.poll(() => document.activeElement?.id).toBe('main');
      await userEvent.keyboard('{Tab}');
      await expect.element(page.getByRole('button', { name: '外側の前のボタン' })).toHaveFocus();
    },
  );

  it('背景を押しても閉じない', async () => {
    const handleClose = vi.fn();
    await render(<Harness handleClose={handleClose} />);
    await openModal();

    // 画面の左上はモーダルの外で、::backdrop が覆っている
    await userEvent.click(page.elementLocator(document.body), {
      position: { x: 5, y: 5 },
      force: true,
    });
    await waitForNextFrame();
    expect(getDialog().open).toBe(true);
    expect(handleClose).not.toHaveBeenCalled();
  });

  it('close イベントが届くまでの間に開き直していたら、閉じたことを伝えない', async () => {
    const handleClose = vi.fn();
    const setOpenRef: HarnessProps['setOpenRef'] = { current: null };
    await render(<Harness handleClose={handleClose} setOpenRef={setOpenRef} />);
    await openModal();

    // close イベントは close() のあと別のタスクで届く。同じタスクの中で閉じて開き直し、届く前に開いた状態にする
    const closed = nextClose();
    flushSync(() => setOpenRef.current!(false));
    flushSync(() => setOpenRef.current!(true));
    await closed;

    expect(handleClose).not.toHaveBeenCalled();
    expect(getDialog().open).toBe(true);
  });
});
