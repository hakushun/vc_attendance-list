import { useState } from 'react';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import type { Attendance } from '../../../../redux/modules/app/attendance';
import { waitForNextFrame } from '../../../../testUtils/browser';
import { Modal } from '../../../uiParts/Modal';
import { AttendanceTable } from '../AttendanceTable';

const LONG_REMARK = '長い備考。'.repeat(60);

const attendances: Attendance[] = [
  {
    userId: 'u1',
    occupation: 'working',
    name: '山田',
    part: 'Vn',
    comment: 'よろしく',
    attendances: [
      { dateId: 'd1', attendance: 'late', remark: '30分遅れ' },
      { dateId: 'd2', attendance: 'leavingEarly', remark: '16時に早退' },
    ],
  },
  {
    userId: 'u2',
    occupation: 'student',
    name: '佐藤',
    part: 'Va',
    comment: '',
    attendances: [
      { dateId: 'd1', attendance: 'undecided', remark: LONG_REMARK },
      { dateId: 'd2', attendance: 'presence', remark: '' },
    ],
  },
];

// 行のハイライトは親（index.tsx）の状態で切り替わるため、同じ形の状態を持たせる。
// index.tsx は Redux の hooks を通すため、ここでは表示部分だけを描画する
const Harness = ({ isModalOpen = false }: { isModalOpen?: boolean }) => {
  const [highlighted, setHighlighted] = useState<ReadonlySet<string>>(new Set());
  const toggle = (userId: string) =>
    setHighlighted((prev) => {
      const next = new Set(prev);
      if (next.has(userId)) next.delete(userId);
      else next.add(userId);
      return next;
    });
  return (
    <main id="main" tabIndex={-1}>
      <AttendanceTable
        user={{ id: 'u1', email: 'u1@example.com' }}
        event={{
          id: 'e1',
          title: '定期演奏会',
          detail: '',
          dates: [
            { id: 'd1', day: '2026-12-05', time: '18:00' },
            { id: 'd2', day: '2026-12-12', time: '18:00' },
          ],
        }}
        attendances={attendances}
        parts={[
          { id: 'p1', name: 'Vn' },
          { id: 'p2', name: 'Va' },
        ]}
        selectedPartNames={[]}
        handleTogglePart={() => {}}
        handleShowAllParts={() => {}}
        highlightedUserIds={highlighted}
        handleToggleHighlight={toggle}
        hiddenColumns={new Set()}
        handleHideColumn={() => {}}
        handleShowAllColumns={() => {}}
        handleFocusPractice={() => {}}
        programs={[]}
        roles={[]}
        practice={{ locations: [], plans: [], remarks: [] }}
        handleFocusAttendance={() => {}}
        selectedId=""
        handleFocusProgram={() => {}}
      />
      <Modal isOpen={isModalOpen} labelledBy="modal-title" handleClose={() => {}}>
        <h3 id="modal-title">出欠の登録</h3>
      </Modal>
    </main>
  );
};

const remarkButton = (name: string, dateId: string) =>
  document.evaluate(
    `//tbody/tr[contains(., '${name}')]/td[@data-columns='${dateId}']/button`,
    document,
    null,
    XPathResult.FIRST_ORDERED_NODE_TYPE,
  ).singleNodeValue as HTMLButtonElement;
const popoverOf = (button: HTMLButtonElement) =>
  document.getElementById(button.getAttribute('popovertarget')!)!;
const isOpen = (button: HTMLButtonElement) => popoverOf(button).matches(':popover-open');
const row = (name: string) =>
  Array.from(document.querySelectorAll('tbody tr')).find((tr) =>
    tr.textContent?.includes(name),
  ) as HTMLTableRowElement;
const backgroundOf = (element: Element) => getComputedStyle(element).backgroundColor;

describe('AttendanceTable の備考（実ブラウザ）', () => {
  beforeEach(async () => {
    await page.viewport(1280, 800);
    await render(<Harness />);
  });

  it('押すと備考が開き、もう一度押すと閉じる', async () => {
    const button = remarkButton('山田', 'd1');
    await userEvent.click(page.elementLocator(button));
    await expect.poll(() => isOpen(button)).toBe(true);
    expect(popoverOf(button).textContent).toBe('30分遅れ');

    await userEvent.click(page.elementLocator(button));
    await expect.poll(() => isOpen(button)).toBe(false);
  });

  it('キーボードで Enter を押すと開き、もう一度 Enter で閉じる', async () => {
    const button = remarkButton('山田', 'd1');
    button.focus();
    await userEvent.keyboard('{Enter}');
    await expect.poll(() => isOpen(button)).toBe(true);

    await userEvent.keyboard('{Enter}');
    await expect.poll(() => isOpen(button)).toBe(false);
  });

  it('Esc で閉じる', async () => {
    const button = remarkButton('山田', 'd1');
    await userEvent.click(page.elementLocator(button));
    await expect.poll(() => isOpen(button)).toBe(true);

    await userEvent.keyboard('{Escape}');
    await expect.poll(() => isOpen(button)).toBe(false);
  });

  it('備考の外をクリックすると閉じる', async () => {
    const button = remarkButton('山田', 'd1');
    await userEvent.click(page.elementLocator(button));
    await expect.poll(() => isOpen(button)).toBe(true);

    await userEvent.click(page.getByRole('heading', { name: '定期演奏会の出欠表' }));
    await expect.poll(() => isOpen(button)).toBe(false);
  });

  it('別の備考を押すと、先に開いていた備考が閉じ、新しい備考だけが開く', async () => {
    const first = remarkButton('山田', 'd1');
    const second = remarkButton('山田', 'd2');
    await userEvent.click(page.elementLocator(first));
    await expect.poll(() => isOpen(first)).toBe(true);

    await userEvent.click(page.elementLocator(second));
    await expect.poll(() => isOpen(second)).toBe(true);
    expect(isOpen(first)).toBe(false);
  });

  it('備考はボタンのすぐ上に表示される', async () => {
    const button = remarkButton('山田', 'd1');
    await userEvent.click(page.elementLocator(button));
    await expect.poll(() => isOpen(button)).toBe(true);

    const buttonRect = button.getBoundingClientRect();
    const remarkRect = popoverOf(button).getBoundingClientRect();
    // CSS で margin-bottom: 4px を空けてボタンの上に置いている
    expect(buttonRect.top - remarkRect.bottom).toBeGreaterThanOrEqual(0);
    expect(buttonRect.top - remarkRect.bottom).toBeLessThanOrEqual(8);
    // 横はボタンの左端から右へ伸びる
    expect(Math.abs(remarkRect.left - buttonRect.left)).toBeLessThanOrEqual(1);
  });

  it('上に収まらない備考は、向きを反転してボタンの下に表示される', async () => {
    // 上には収まらず、下には収まる高さにする。どちらにも収まらないときの位置はブラウザごとに違うため
    await page.viewport(800, 900);
    const button = remarkButton('佐藤', 'd1');
    await userEvent.click(page.elementLocator(button));
    await expect.poll(() => isOpen(button)).toBe(true);

    const buttonRect = button.getBoundingClientRect();
    const remarkRect = popoverOf(button).getBoundingClientRect();
    expect(remarkRect.height).toBeGreaterThan(buttonRect.top);
    expect(remarkRect.top).toBeGreaterThanOrEqual(buttonRect.bottom);
  });

  it('備考を開いても、その行のハイライトは切り替わらない', async () => {
    const before = backgroundOf(row('山田'));
    await userEvent.click(page.elementLocator(remarkButton('山田', 'd1')));
    await waitForNextFrame();
    expect(backgroundOf(row('山田'))).toBe(before);
  });
});

describe('AttendanceTable の行のハイライト（実ブラウザ）', () => {
  beforeEach(async () => {
    await page.viewport(1280, 800);
    await render(<Harness />);
  });

  it('行を押すと、固定列のセルを含めて行全体がハイライト色になり、もう一度押すと戻る', async () => {
    const target = row('佐藤');
    const comment = target.cells[target.cells.length - 2];
    const [partCell, nameCell] = Array.from(target.cells);
    const before = [target, partCell, nameCell].map(backgroundOf);

    await userEvent.click(page.elementLocator(comment));
    await expect.poll(() => backgroundOf(target)).not.toBe(before[0]);
    // 固定列のセルは自身の背景色で行の色を覆うため、行と同じ色になっていることを確かめる
    expect(backgroundOf(partCell)).toBe(backgroundOf(target));
    expect(backgroundOf(nameCell)).toBe(backgroundOf(target));

    await userEvent.click(page.elementLocator(comment));
    await expect.poll(() => [target, partCell, nameCell].map(backgroundOf)).toEqual(before);
  });
});

describe('AttendanceTable とモーダルの重なり（実ブラウザ）', () => {
  it('モーダルを開くと、出欠表の sticky ヘッダー・固定列より手前に表示される', async () => {
    await page.viewport(1280, 800);
    const screen = await render(<Harness />);
    await screen.rerender(<Harness isModalOpen />);
    const dialog = document.querySelector('dialog')!;
    await expect.poll(() => dialog.open).toBe(true);

    const topmostAt = (element: Element) => {
      const rect = element.getBoundingClientRect();
      return document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2);
    };
    const stickyHeader = document.querySelector('thead th')!;
    const stickyName = row('山田').cells[1];
    // ::backdrop で覆われた位置では dialog 自体が返る
    expect(dialog.contains(topmostAt(stickyHeader))).toBe(true);
    expect(dialog.contains(topmostAt(stickyName))).toBe(true);
    expect(dialog.contains(topmostAt(dialog))).toBe(true);
  });
});
