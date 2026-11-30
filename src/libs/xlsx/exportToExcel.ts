import * as XLSX from 'xlsx';

export const convertTableToWorkbook = (table: HTMLTableElement): XLSX.WorkBook => {
  const workbook = XLSX.utils.table_to_book(table);
  // パートの絞り込みで隠した行に SheetJS が非表示の印を付け、Excel 上でも折りたたまれてしまう。
  // 出欠表は絞り込みに関係なく常に全員分を出力したいため、行の表示設定ごと捨てる
  workbook.SheetNames.forEach((name) => {
    delete workbook.Sheets[name]['!rows'];
  });
  return workbook;
};

export const exportToExcel = (e: React.MouseEvent<HTMLButtonElement, MouseEvent>): void => {
  const target = e.currentTarget.closest('table');
  if (!target) return;
  if (window.confirm('エクセルをダウンロードしますか？')) {
    XLSX.writeFile(convertTableToWorkbook(target), '出欠表.xlsx');
  }
};
