import type { Attendance } from '../../src/redux/modules/app/attendance';
import type { Event } from '../../src/redux/modules/app/event';
import { setDocument } from './emulator';

// 過去の日付の列は出欠表で隠れるため、先の日付にする
// ID に - を含めておく。以前は入力欄の id を - で区切って ID を取り出しており、- を含む ID で壊れていた（#76）
export const SPRING_CONCERT: Event = {
  id: 'spring-concert',
  title: '春の定期演奏会',
  detail: '',
  dates: [
    { id: 'spring-d1', day: '2099-04-04', time: '13:00~17:00' },
    { id: 'spring-d2', day: '2099-04-11', time: '13:00~17:00' },
  ],
};
export const AUTUMN_CONCERT: Event = {
  id: 'autumn-concert',
  title: '秋の定期演奏会',
  detail: '',
  dates: [{ id: 'autumn-d1', day: '2099-10-03', time: '13:00~17:00' }],
};

export const PARTS = [
  { id: 'part-vn', name: 'Vn' },
  { id: 'part-va', name: 'Va' },
  { id: 'part-vc', name: 'Vc' },
];

// アプリがイベントを作るときと同じ形で、イベントに付随するデータもまとめて置く（libs/firestore の create*）
export const seedEvent = async (event: Event): Promise<void> => {
  await setDocument(`events/${event.id}`, event);
  await setDocument(`parts/${event.id}`, { part: PARTS });
  await setDocument(`programs/${event.id}`, { program: [] });
  await setDocument(`roles/${event.id}`, {});
  await Promise.all(
    event.dates.map((date) =>
      setDocument(`practices/${event.id}/practice/${date.id}`, {
        location: { name1: '', name2: '', url: '', dateId: date.id },
        plan: { category: '', schedule: '', dateId: date.id },
        remark: { content: '', dateId: date.id },
      }),
    ),
  );
};

export const seedAttendance = async (eventId: string, attendance: Attendance): Promise<void> => {
  await setDocument(`attendances/${eventId}/attendance/${attendance.userId}`, attendance);
};
