import type React from 'react';
import { useId } from 'react';
import type { Message } from '../../../redux/modules/ui/dialog';
import { Modal } from '../Modal';
import { SecondaryButton } from '../SecondaryButton';
import styles from './index.module.scss';

type Props = {
  dialogIsOpened: boolean;
  dialogMessage: Message;
  handleCloseDialog: () => void;
};
export const Dialog: React.FC<Props> = ({ dialogIsOpened, dialogMessage, handleCloseDialog }) => {
  const titleId = useId();

  return (
    <Modal isOpen={dialogIsOpened} labelledBy={titleId} handleClose={handleCloseDialog}>
      <div className={styles.root}>
        {/* Heading を使うと見た目が変わるため、見出しの要素だけ h3 にして既存のスタイルを当てる。レベルは他のモーダルの見出しに揃える */}
        <h3 id={titleId} className={styles.title}>
          {dialogMessage.title}
        </h3>
        <div>{dialogMessage.description}</div>
        <SecondaryButton label="閉じる" disabled={false} handleClick={handleCloseDialog} />
      </div>
    </Modal>
  );
};
