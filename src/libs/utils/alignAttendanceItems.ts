import type { AttendanceItem } from '../../redux/modules/app/attendance';
import type { Date as EventDate } from '../../redux/modules/app/event';

// 出欠の種類に「未回答」が無いため、項目の無い日付は、イベントの日付を追加したときと同じく「出席」で埋める
export const alignAttendanceItems = (
  items: AttendanceItem[],
  dates: EventDate[],
): AttendanceItem[] =>
  dates.map(
    (date) =>
      items.find((item) => item.dateId === date.id) ?? {
        dateId: date.id,
        attendance: 'presence',
        remark: '',
      },
  );
