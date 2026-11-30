import { useCallback } from 'react';
import { useSelector } from 'react-redux';
import { useAppDispatch } from './useAppDispatch';
import {
  selectPasswordResetIsShown,
  selectPracticeModalIsShown,
  togglePasswordReset,
  togglePracticeModal,
} from '../redux/modules/ui/modal';

type Hooks = {
  practiceModalIsShown: boolean;
  passwordResetIsShown: boolean;
  handleClosePracticeModal: () => void;
  handleTogglePasswordReset: () => void;
  handleClosePasswordReset: () => void;
};

export const useModal = (): Hooks => {
  const dispatch = useAppDispatch();
  const practiceModalIsShown = useSelector(selectPracticeModalIsShown);
  const passwordResetIsShown = useSelector(selectPasswordResetIsShown);

  // 閉じる処理は dialog の close イベントからも呼ばれ、そのときには既に閉じていることがある。
  // 反転（toggle）にすると開き直してしまうため、閉じる専用の処理にする
  const handleClosePracticeModal = useCallback(() => {
    dispatch(togglePracticeModal(false));
  }, [dispatch]);

  const handleTogglePasswordReset = useCallback(() => {
    dispatch(togglePasswordReset(!passwordResetIsShown));
  }, [dispatch, passwordResetIsShown]);

  const handleClosePasswordReset = useCallback(() => {
    dispatch(togglePasswordReset(false));
  }, [dispatch]);

  return {
    practiceModalIsShown,
    passwordResetIsShown,
    handleClosePracticeModal,
    handleTogglePasswordReset,
    handleClosePasswordReset,
  };
};
