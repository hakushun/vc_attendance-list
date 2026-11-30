// @vitest-environment jsdom
import type React from 'react';
import { hideColumns } from '../hideColumns';
import { showAllColumns } from '../showAllColumns';

// AttendanceTable と同じく、日付ごとの列のセルに data-columns で日付の ID を付けた表
const renderTable = () => {
  document.body.innerHTML = `
    <table>
      <tr>
        <td><button id="show-all" type="button">全列表示</button></td>
        <td data-columns="date1"><button id="hide-date1" type="button">列の非表示</button></td>
        <td data-columns="date2"><button id="hide-date2" type="button">列の非表示</button></td>
      </tr>
      <tr>
        <td>sample user</td>
        <td data-columns="date1">○</td>
        <td data-columns="date2">×</td>
      </tr>
    </table>
    <table>
      <tr><td data-columns="date1">別の表</td></tr>
    </table>
  `;
};

const click = (handler: typeof hideColumns, id: string) => {
  const button = document.getElementById(id) as HTMLButtonElement;
  handler({ currentTarget: button } as React.MouseEvent<HTMLButtonElement, MouseEvent>);
};

const hiddenTexts = () =>
  Array.from(document.querySelectorAll('.isHidden')).map((cell) => cell.textContent?.trim());

describe('列の非表示・全列表示', () => {
  beforeEach(() => {
    renderTable();
  });

  it('列の非表示を押すと、その日付の列のセルだけが隠れる', () => {
    click(hideColumns, 'hide-date1');
    expect(hiddenTexts()).toEqual(['列の非表示', '○']);
  });
  it('別の表にある同じ日付のセルは隠れない', () => {
    click(hideColumns, 'hide-date1');
    expect(document.querySelectorAll('table')[1].querySelector('.isHidden')).toBeNull();
  });
  it('全列表示を押すと、隠したすべての列が表示に戻る', () => {
    click(hideColumns, 'hide-date1');
    click(hideColumns, 'hide-date2');
    expect(hiddenTexts()).toHaveLength(4);

    click(showAllColumns, 'show-all');
    expect(hiddenTexts()).toEqual([]);
  });
});
