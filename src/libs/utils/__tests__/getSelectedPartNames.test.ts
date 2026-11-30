import type { Part } from '../../../redux/modules/app/part';
import { getSelectedPartNames, isPartShown } from '../getSelectedPartNames';

const parts: Part[] = [
  { id: '01F937G3VMXWPPEV6WN1TJ51QW', name: 'Fl' },
  { id: '01F937G3VM7M7HZ9QMRVM02E05', name: 'Ob' },
  { id: '01F937G3VM7M7HZ9QMRVM02E06', name: 'Vn' },
];

describe('getSelectedPartNames', () => {
  it('選択したパート名をパートの設定順で返す', () => {
    expect(getSelectedPartNames(['Vn', 'Fl'], parts)).toEqual(['Fl', 'Vn']);
  });
  it('改名・削除などで存在しなくなったパート名は選択から除く', () => {
    expect(getSelectedPartNames(['Hr', 'Ob'], parts)).toEqual(['Ob']);
  });
  it('同名のパートが複数あっても選択したパート名は1つとして返す', () => {
    const duplicatedParts: Part[] = [...parts, { id: '01F937G3VM7M7HZ9QMRVM02E07', name: 'Fl' }];
    expect(getSelectedPartNames(['Fl'], duplicatedParts)).toEqual(['Fl']);
  });
  it('未選択なら空配列を返す', () => {
    expect(getSelectedPartNames([], parts)).toEqual([]);
  });
});

describe('isPartShown', () => {
  it('未選択なら全パートを表示する', () => {
    expect(isPartShown('Fl', [])).toBe(true);
  });
  it('選択したパートは表示する', () => {
    expect(isPartShown('Ob', ['Fl', 'Ob'])).toBe(true);
  });
  it('選択していないパートは表示しない', () => {
    expect(isPartShown('Vn', ['Fl', 'Ob'])).toBe(false);
  });
});
