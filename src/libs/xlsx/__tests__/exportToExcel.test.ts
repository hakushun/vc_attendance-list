// @vitest-environment jsdom
import * as XLSX from 'xlsx';
import { convertTableToWorkbook } from '../exportToExcel';

const createTable = (): HTMLTableElement => {
  const table = document.createElement('table');
  table.innerHTML = `
    <thead><tr><th>パート</th><th>名前</th></tr></thead>
    <tbody>
      <tr><td>Fl</td><td>山田</td></tr>
      <tr hidden><td>Ob</td><td>佐藤</td></tr>
    </tbody>`;
  document.body.appendChild(table);
  return table;
};

describe('convertTableToWorkbook', () => {
  afterEach(() => {
    document.body.innerHTML = '';
  });

  it('画面で隠している行も含めて全行を出力する', () => {
    const workbook = convertTableToWorkbook(createTable());
    const sheet = workbook.Sheets[workbook.SheetNames[0]];
    expect(XLSX.utils.sheet_to_json(sheet, { header: 1 })).toEqual([
      ['パート', '名前'],
      ['Fl', '山田'],
      ['Ob', '佐藤'],
    ]);
  });

  it('画面で隠している行を Excel 上で非表示にしない', () => {
    const workbook = convertTableToWorkbook(createTable());
    const sheet = workbook.Sheets[workbook.SheetNames[0]];
    expect(sheet['!rows']?.some((row) => row?.hidden)).toBeFalsy();
  });
});
