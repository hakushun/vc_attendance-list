import type React from 'react';
import { useDialog } from '../../../hooks/useDialog';
import { Dialog as Presentational } from './Dialog';

export const Dialog: React.FC = () => {
  const { dialogIsOpened, dialogMessage, handleCloseDialog } = useDialog();

  return (
    <Presentational
      dialogIsOpened={dialogIsOpened}
      dialogMessage={dialogMessage}
      handleCloseDialog={handleCloseDialog}
    />
  );
};
