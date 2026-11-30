// Vitest Browser Mode の setup file
// アプリと同じ見た目・フォーカスの表示で確かめるため、_app.tsx と同じグローバルなスタイルを読み込む
import './styles/reset.scss';
import './styles/global.scss';

declare module 'vitest/browser' {
  interface BrowserCommands {
    emulateMedia: (_options: {
      reducedMotion?: 'reduce' | 'no-preference' | null;
      forcedColors?: 'active' | 'none' | null;
    }) => Promise<void>;
  }
}
