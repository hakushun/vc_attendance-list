import type React from 'react';
import { useEffect, useRef } from 'react';
import { CloseButton } from '../CloseButton';
import styles from './index.module.scss';

type Props = {
  isOpen: boolean;
  labelledBy: string;
  handleClose: () => void;
  children: React.ReactNode;
};
// closedby="any"（外側クリックで閉じる）は付けない。以前のモーダルも外側クリックでは閉じず、Safari が未対応で代替コードも要るため
export const Modal: React.FC<Props> = ({ isOpen, labelledBy, handleClose, children }) => {
  const dialogRef = useRef<HTMLDialogElement>(null);

  // 開いているときだけ描画する形にすると、閉じるときに dialog が DOM から外されるだけで close() が呼ばれず、
  // ブラウザが開く前の要素へフォーカスを戻さないため、常に描画して開閉だけを切り替える
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (isOpen && !dialog.open) dialog.showModal();
    if (!isOpen && dialog.open) dialog.close();
  }, [isOpen]);

  const handleDialogClose = () => {
    // close イベントは close() のあと非同期に届くため、その間に開き直していたら新しく開いた状態を閉じないよう無視する
    const dialog = dialogRef.current;
    if (!dialog || dialog.open) return;
    // 開く前にフォーカスしていたボタンが disabled になるなどして戻り先が無いと、Chrome は body に落とし、
    // WebKit は dialog の中に残す（このあと中身を消すと body に落ちる）。どちらも Tab が先頭からになるため main に移す
    const active = document.activeElement;
    if (!active || active === document.body || dialog.contains(active)) {
      document.getElementById('main')?.focus();
    }
    // Esc や戻るジェスチャーで閉じたときに Redux の状態を合わせる
    handleClose();
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={labelledBy}
      className={styles.root}
      onClose={handleDialogClose}>
      {isOpen && (
        <>
          {children}
          <CloseButton handleToggle={handleClose} />
        </>
      )}
    </dialog>
  );
};
