import { useCallback, useEffect } from 'react';
import { useSelector } from 'react-redux';
import { useAppDispatch } from './useAppDispatch';
import { collection, onSnapshot } from 'firebase/firestore';
import { getInstance } from '../libs/firestore/getInstance';
import { alignAttendanceItems } from '../libs/utils/alignAttendanceItems';
import { isAttendanceInvalid } from '../libs/utils/isAttendanceInvalid';
import type { Attendance } from '../redux/modules/app/attendance';
import { selectAttendance } from '../redux/modules/app/attendance';
import {
  create,
  remove,
  selectAttendances,
  selectBreakdownAttendances,
  selectIsLoading,
  subscribeAtendances,
  update,
} from '../redux/modules/domain/attendances';
import { update as updateRoles } from '../redux/modules/domain/roles';
import { selectRole } from '../redux/modules/app/role';
import { selectUser } from '../redux/modules/app/user';
import { selectEvents } from '../redux/modules/domain/events';

type Hooks = {
  attendances: Attendance[];
  isLoading: boolean;
  breakdownAttendances: {
    presence: Attendance[];
    late: Attendance[];
    leavingEarly: Attendance[];
    undecided: Attendance[];
    absence: Attendance[];
  };
  handleCreate: (_e: React.MouseEvent<HTMLButtonElement, MouseEvent>) => void;
  handleUpdate: (_e: React.MouseEvent<HTMLButtonElement, MouseEvent>) => void;
  handleRemove: () => void;
};
export const useAttendances = (eventId: string): Hooks => {
  const db = getInstance();
  const dispatch = useAppDispatch();
  const user = useSelector(selectUser);
  const role = useSelector(selectRole);
  const attendance = useSelector(selectAttendance);
  const attendances = useSelector(selectAttendances);
  const isLoading = useSelector(selectIsLoading);
  const breakdownAttendances = useSelector(selectBreakdownAttendances);
  const events = useSelector(selectEvents);

  // フォームを開いている間にイベントの日付が変わると、フォームの出欠は古い日付のままになる。
  // 保存は日付の一覧を丸ごと上書きするため、イベント更新時にそろえた内容を古い一覧で消さないよう、保存の直前に最新の日付へそろえる
  const getAlignedAttendance = useCallback((): Attendance => {
    const event = events.find((item) => item.id === eventId);
    if (!event) return attendance;
    return {
      ...attendance,
      attendances: alignAttendanceItems(attendance.attendances, event.dates),
    };
  }, [attendance, eventId, events]);

  const handleCreate = useCallback(
    (e: React.MouseEvent<HTMLButtonElement, MouseEvent>) => {
      e.preventDefault();
      if (!eventId || isAttendanceInvalid(attendance) || !user) return;
      dispatch(create({ eventId, attendance: getAlignedAttendance() }));
      dispatch(updateRoles({ eventId, role, userId: user.id }));
    },
    [attendance, dispatch, eventId, getAlignedAttendance, role, user],
  );

  const handleUpdate = useCallback(
    (e: React.MouseEvent<HTMLButtonElement, MouseEvent>) => {
      e.preventDefault();
      if (!eventId || isAttendanceInvalid(attendance) || !user) return;
      dispatch(update({ eventId, attendance: getAlignedAttendance() }));
      dispatch(updateRoles({ eventId, role, userId: user.id }));
    },
    [attendance, dispatch, eventId, getAlignedAttendance, role, user],
  );

  const handleRemove = useCallback(() => {
    dispatch(remove({ eventId, attendance }));
  }, [attendance, dispatch, eventId]);

  useEffect(() => {
    const unsubscribe = onSnapshot(
      collection(db, 'attendances', eventId, 'attendance'),
      (snapshot) => {
        const items: Attendance[] = [];
        snapshot.forEach((docSnapshot) => items.push(docSnapshot.data() as Attendance));
        dispatch(subscribeAtendances(items));
      },
    );
    return () => unsubscribe();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [eventId]);

  return { attendances, isLoading, breakdownAttendances, handleCreate, handleUpdate, handleRemove };
};
