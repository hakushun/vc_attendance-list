import { doc, getDoc, setDoc, deleteDoc, collection, getDocs } from 'firebase/firestore';
import type { Attendance } from '../../redux/modules/app/attendance';
import type { Event } from '../../redux/modules/app/event';
import type { CreatePayload } from '../../redux/modules/domain/events';
import { getAttendancesToSync } from '../utils/getAttendancesToSync';
import { getInstance } from './getInstance';

const db = getInstance();

const fetchEvent = async (id: string): Promise<Event> => {
  const docRef = doc(db, 'events', id);
  const docSnap = await getDoc(docRef);
  return docSnap.data() as Event;
};

export const createEvent = async (event: CreatePayload): Promise<Event> => {
  const docRef = doc(collection(db, 'events'));
  const { id } = docRef;
  await setDoc(docRef, { ...event, id });
  return fetchEvent(id);
};

const getCurrentAttendances = async (event: Event) => {
  const querySnapshot = await getDocs(collection(db, 'attendances', event.id, 'attendance'));
  const result: Attendance[] = [];
  querySnapshot.forEach((docSnapshot) => {
    result.push(docSnapshot.data() as Attendance);
  });
  return result;
};

export const updateEvent = async (event: Event): Promise<Event> => {
  const previousDateIds = (await fetchEvent(event.id)).dates.map(({ id }) => id);
  const docRef = doc(db, 'events', event.id);
  await setDoc(docRef, event, { merge: true });

  // 追加になった日時に紐づくpracticeを作成
  await Promise.all(
    event.dates.map((date) => {
      const practice = {
        location: { dateId: date.id },
        plan: { dateId: date.id },
        remark: { dateId: date.id },
      };
      const practiceDocRef = doc(db, 'practices', event.id, 'practice', date.id);
      return setDoc(practiceDocRef, practice, { merge: true });
    }),
  );

  // 日付を変えていない更新では出欠に触らない。以前の更新が途中で失敗するなどして、すでに日付と食い違っている
  // 出欠が残っていると、タイトルだけの編集でもその人の出欠を書くことになり、管理者以外では拒否されるため
  const dateIds = event.dates.map(({ id }) => id);
  if (
    dateIds.length === previousDateIds.length &&
    dateIds.every((id, i) => id === previousDateIds[i])
  ) {
    return fetchEvent(event.id);
  }

  // 追加・削除した日付を、登録済みの出欠に足し引きする。日付が変わらない人の出欠は書かない
  const currentAttendances = await getCurrentAttendances(event);
  const attendancesToSync = getAttendancesToSync(event.dates, currentAttendances);
  await Promise.all(
    attendancesToSync.map((item) => {
      const attendanceDocRef = doc(db, 'attendances', event.id, 'attendance', item.userId);
      return setDoc(attendanceDocRef, item, { merge: true });
    }),
  );
  return fetchEvent(event.id!);
};

export const removeEvent = async (event: Event): Promise<void> => {
  await deleteDoc(doc(db, 'events', event.id));
  await deleteDoc(doc(db, 'parts', event.id));
  await Promise.all(
    event.dates.map((date) => deleteDoc(doc(db, 'practices', event.id, 'practice', date.id))),
  );
  await deleteDoc(doc(db, 'programs', event.id));
  await deleteDoc(doc(db, 'roles', event.id));
};
