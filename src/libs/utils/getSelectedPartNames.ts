import type { Part } from '../../redux/modules/app/part';

// 出欠はパートを ID ではなく名前で持つため、選択も名前で扱う
export const getSelectedPartNames = (selectedNames: string[], parts: Part[]): string[] =>
  parts.map((part) => part.name).filter((name) => selectedNames.includes(name));

export const isPartShown = (partName: string, selectedNames: string[]): boolean =>
  selectedNames.length === 0 || selectedNames.includes(partName);
