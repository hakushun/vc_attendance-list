import { useCallback } from 'react';
import { useSelector } from 'react-redux';
import { useAppDispatch } from './useAppDispatch';
import type { Message } from '../redux/modules/ui/dialog';
import { selectDialogIsOpened, selectDialogMessage, toggle } from '../redux/modules/ui/dialog';

type Hooks = {
  dialogIsOpened: boolean;
  dialogMessage: Message;
  handleCloseDialog: () => void;
};
export const useDialog = (): Hooks => {
  const dispatch = useAppDispatch();
  const dialogIsOpened = useSelector(selectDialogIsOpened);
  const dialogMessage = useSelector(selectDialogMessage);

  // dialog の close イベントからも呼ばれるため、反転ではなく閉じる専用にする（useModal と同じ理由）
  const handleCloseDialog = useCallback(() => {
    dispatch(toggle(false));
  }, [dispatch]);

  return { dialogIsOpened, dialogMessage, handleCloseDialog };
};
