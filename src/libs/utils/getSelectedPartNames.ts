import type { Part } from '../../redux/modules/app/part';

// 出欠はパートを ID ではなく名前で持つため、選択も名前で扱う。
// パート設定は同名の登録を禁止していないため、重複を除かないと選択数が実際より多く数えられる
export const getSelectedPartNames = (selectedNames: string[], parts: Part[]): string[] => [
  ...new Set(parts.map((part) => part.name).filter((name) => selectedNames.includes(name))),
];

export const isPartShown = (partName: string, selectedNames: string[]): boolean =>
  selectedNames.length === 0 || selectedNames.includes(partName);
