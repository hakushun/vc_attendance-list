import React from 'react';
import styles from './index.module.scss';

// value を付けない progress は「進み具合が分からない処理中」として支援技術に伝わる
export const Loading: React.FC = React.memo(() => (
  <progress aria-label="読み込み中" className={styles.root} />
));
