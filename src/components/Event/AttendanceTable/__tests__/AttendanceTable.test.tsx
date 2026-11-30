// @vitest-environment jsdom
import { act } from 'react';
import type { Root } from 'react-dom/client';
import { createRoot } from 'react-dom/client';
import { Provider } from 'react-redux';
import * as XLSX from 'xlsx';
import { convertTableToWorkbook } from '../../../../libs/xlsx/exportToExcel';
import type { Attendance } from '../../../../redux/modules/app/attendance';
import { initStore } from '../../../../redux/store';
import { AttendanceTable } from '..';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const attendances: Attendance[] = [
  {
    userId: 'u1',
    occupation: 'working',
    name: '山田',
    part: 'Vn',
    comment: 'よろしく',
    attendances: [{ dateId: 'd1', attendance: 'late', remark: '30分遅れ' }],
  },
  {
    userId: 'u2',
    occupation: 'student',
    name: '佐藤',
    part: 'Va',
    comment: '',
    attendances: [{ dateId: 'd1', attendance: 'presence', remark: '' }],
  },
];

describe('出欠表の操作', () => {
  let container: HTMLDivElement;
  let root: Root;

  const getRow = (name: string) =>
    Array.from(container.querySelectorAll('tbody tr')).find((tr) =>
      tr.textContent?.includes(name),
    ) as HTMLTableRowElement;
  const getCommentCell = (name: string) => {
    const { cells } = getRow(name);
    return cells[cells.length - 2];
  };
  const isHighlighted = (name: string) => /highlighted/.test(getRow(name).className);
  const click = (element: Element) => {
    act(() => {
      (element as HTMLElement).click();
    });
  };
  const getPartCheckbox = (part: string) =>
    container.querySelector<HTMLInputElement>(`input[type="checkbox"][value="${part}"]`)!;
  const exportRows = () => {
    const workbook = convertTableToWorkbook(container.querySelector('table')!);
    // 空のセルは配列の穴になるため、比べやすいよう空文字にそろえる
    return XLSX.utils
      .sheet_to_json<unknown[]>(workbook.Sheets[workbook.SheetNames[0]], { header: 1 })
      .map((row) => Array.from(row, (value) => value ?? ''));
  };

  const store = initStore();
  const render = (eventId: string) => {
    act(() => {
      root.render(
        <Provider store={store}>
          <AttendanceTable
            user={{ id: 'u1', email: 'u1@example.com' }}
            event={{
              id: eventId,
              title: '定期演奏会',
              detail: '',
              dates: [{ id: 'd1', day: '2999-12-05', time: '18:00' }],
            }}
            attendances={attendances}
            parts={[
              { id: 'p1', name: 'Vn' },
              { id: 'p2', name: 'Va' },
            ]}
            isLoading={false}
            handleFocusPractice={() => {}}
            programs={[]}
            roles={[]}
            practice={{ locations: [], plans: [], remarks: [] }}
          />
        </Provider>,
      );
    });
  };

  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
    render('e1');
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
  });

  describe('行のハイライト', () => {
    it('行を押すとハイライトされ、もう一度押すと元に戻る', () => {
      click(getCommentCell('山田'));
      expect(isHighlighted('山田')).toBe(true);
      expect(isHighlighted('佐藤')).toBe(false);

      click(getCommentCell('山田'));
      expect(isHighlighted('山田')).toBe(false);
    });

    it('パートの絞り込みで行を隠してから戻しても、ハイライトが残る', () => {
      click(getCommentCell('山田'));
      click(getPartCheckbox('Va'));
      expect(getRow('山田').hidden).toBe(true);

      click(getPartCheckbox('Va'));
      expect(getRow('山田').hidden).toBe(false);
      expect(isHighlighted('山田')).toBe(true);
    });

    it('自分の名前（編集用のボタン）を押しても、ハイライトは切り替わらない', () => {
      click(
        Array.from(getRow('山田').querySelectorAll('button')).find(
          (button) => button.textContent === '山田',
        )!,
      );
      expect(isHighlighted('山田')).toBe(false);
    });
  });

  it('別のイベントに移ると、ハイライトとパートの絞り込みは引き継がれない', () => {
    click(getCommentCell('山田'));
    click(getPartCheckbox('Vn'));
    expect(isHighlighted('山田')).toBe(true);
    expect(getRow('佐藤').hidden).toBe(true);

    render('e2');
    expect(isHighlighted('山田')).toBe(false);
    expect(getRow('佐藤').hidden).toBe(false);
    expect(getPartCheckbox('Vn').checked).toBe(false);
  });

  describe('備考', () => {
    it('備考のある出欠は、備考を popover として開くボタンになる', () => {
      const button = getRow('山田').querySelector<HTMLButtonElement>('button[popovertarget]')!;
      const popover = document.getElementById(button.getAttribute('popovertarget')!)!;
      expect(button.textContent).toBe('遅刻');
      expect(popover.getAttribute('popover')).toBe('auto');
      expect(popover.textContent).toBe('30分遅れ');
    });

    it('備考のボタンを押しても、行のハイライトは切り替わらない', () => {
      click(getRow('山田').querySelector('button[popovertarget]')!);
      expect(isHighlighted('山田')).toBe(false);
    });
  });

  it('export の内容は、ハイライトや備考の popover に左右されず、変更前と同じセルの文字になる', () => {
    const expected = [
      ['export', '全列表示', '', '列の非表示'],
      ['パート', '名前', '乗り番', '2999-12-05(木)18:00', 'コメント', '区分'],
      ['Vn', '山田', '', '遅刻30分遅れ', 'よろしく', '社会人'],
      ['Va', '佐藤', '', '○', '', '学生'],
    ];
    expect(exportRows()).toEqual(expected);

    click(getCommentCell('山田'));
    expect(exportRows()).toEqual(expected);
  });
});

describe('出欠表の列', () => {
  it('保存済みの出欠の並びや日付が崩れていても、見出しと同じイベントの日付の順にセルが並ぶ', () => {
    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);
    act(() => {
      root.render(
        <Provider store={initStore()}>
          <AttendanceTable
            user={{ id: 'u9', email: '' }}
            event={{
              id: 'e1',
              title: '定期演奏会',
              detail: '',
              dates: [
                { id: 'd1', day: '2999-12-05', time: '18:00' },
                { id: 'd2', day: '2999-12-12', time: '18:00' },
                { id: 'd3', day: '2999-12-19', time: '18:00' },
              ],
            }}
            attendances={[
              {
                userId: 'u1',
                occupation: 'working',
                name: '山田',
                part: 'Vn',
                comment: '',
                // d2 が無く、並びも逆で、イベントから削除された日付の回答が残っている
                attendances: [
                  { dateId: 'd3', attendance: 'absence', remark: '' },
                  { dateId: 'removed', attendance: 'late', remark: '' },
                  { dateId: 'd1', attendance: 'presence', remark: '' },
                ],
              },
            ]}
            parts={[{ id: 'p1', name: 'Vn' }]}
            isLoading={false}
            handleFocusPractice={() => {}}
            programs={[]}
            roles={[]}
            practice={{ locations: [], plans: [], remarks: [] }}
          />
        </Provider>,
      );
    });

    const cells = Array.from(
      container.querySelectorAll<HTMLTableCellElement>('tbody tr td[data-columns]'),
    );
    expect(cells.map((cell) => [cell.dataset.columns, cell.textContent])).toEqual([
      ['d1', '○'],
      ['d2', ''],
      ['d3', '×'],
    ]);

    act(() => root.unmount());
    container.remove();
  });
});
