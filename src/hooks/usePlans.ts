import { useCallback } from 'react';
import { useSelector } from 'react-redux';
import { useAppDispatch } from './useAppDispatch';
import type { Plan } from '../redux/modules/app/plans';
import { changePlan, selectPlans } from '../redux/modules/app/plans';

type Hooks = {
  plans: Plan[];
  handleChangePlans: (
    _dateId: string,
    _e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>,
  ) => void;
};
export const usePlans = (): Hooks => {
  const dispatch = useAppDispatch();
  const plans = useSelector(selectPlans);

  const handleChangePlans = useCallback(
    (dateId: string, e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      dispatch(changePlan({ dateId, [e.target.name]: e.target.value }));
    },
    [dispatch],
  );

  return { plans, handleChangePlans };
};
