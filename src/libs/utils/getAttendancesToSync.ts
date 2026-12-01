import type { Attendance, AttendanceItem } from '../../redux/modules/app/attendance';
import type { Date } from '../../redux/modules/app/event';

// イベントの日付に合わせて、各人の出欠の日付を足し引きする。
// 書き直す必要のある出欠だけを返す。他人の出欠を書けるのは管理者だけ（firestore.rules）のため、
// 日付が変わらない更新（タイトルや詳細だけの変更）で全員分を書くと、管理者以外の更新が失敗する
export const getAttendancesToSync = (dates: Date[], attendances: Attendance[]): Attendance[] =>
  attendances.flatMap((attendance) => {
    const items = dates.map<AttendanceItem>(
      (date) =>
        attendance.attendances.find((item) => item.dateId === date.id) ?? {
          dateId: date.id,
          attendance: 'presence',
          remark: '',
        },
    );
    const isSame =
      items.length === attendance.attendances.length &&
      items.every((item, index) => item.dateId === attendance.attendances[index].dateId);
    return isSame ? [] : [{ ...attendance, attendances: items }];
  });
