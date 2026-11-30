import { useCallback } from 'react';
import { useSelector } from 'react-redux';
import { useAppDispatch } from './useAppDispatch';
import type { AttendanceType, Attendance } from '../redux/modules/app/attendance';
import {
  selectAttendance,
  changeAttendance,
  changeAttendanceItem,
  focusAttendance,
} from '../redux/modules/app/attendance';
import { selectUser } from '../redux/modules/app/user';

type Hooks = {
  attendance: Attendance;
  handleChangeAttendance: (
    _e: React.ChangeEvent<HTMLSelectElement | HTMLInputElement | HTMLTextAreaElement>,
  ) => void;
  handleChangeRemark: (_e: React.ChangeEvent<HTMLInputElement>) => void;
  handleChangeRadio: (_dateId: string, _attendance: AttendanceType) => void;
  handleFocusAttendance: (
    _e: React.MouseEvent<HTMLButtonElement, MouseEvent>,
    _item: Attendance,
  ) => void;
};
export const useAttendance = (): Hooks => {
  const dispatch = useAppDispatch();
  const user = useSelector(selectUser);
  const attendance = useSelector(selectAttendance);

  const handleChangeAttendance = useCallback(
    (e: React.ChangeEvent<HTMLSelectElement | HTMLInputElement | HTMLTextAreaElement>) => {
      dispatch(changeAttendance({ userId: user!.id, [e.target.name]: e.target.value }));
    },
    [dispatch, user],
  );

  const handleChangeRemark = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const dateId = e.target.id.split('-')[1];
      dispatch(changeAttendanceItem({ dateId, remark: e.target.value }));
    },
    [dispatch],
  );

  const handleChangeRadio = useCallback(
    (dateId: string, attendanceType: AttendanceType) => {
      dispatch(changeAttendanceItem({ dateId, attendance: attendanceType }));
    },
    [dispatch],
  );

  const handleFocusAttendance = useCallback(
    (e: React.MouseEvent<HTMLButtonElement, MouseEvent>, item: Attendance) => {
      e.stopPropagation();
      dispatch(focusAttendance(item));
    },
    [dispatch],
  );

  return {
    attendance,
    handleChangeAttendance,
    handleChangeRemark,
    handleChangeRadio,
    handleFocusAttendance,
  };
};
