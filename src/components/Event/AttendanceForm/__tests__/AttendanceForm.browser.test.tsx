import { useState } from 'react';
import { page, server, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import type { Attendance, AttendanceType } from '../../../../redux/modules/app/attendance';
import { focusedWhileTabbing, tabSkipsButtons } from '../../../../testUtils/browser';
import { AttendanceForm } from '../AttendanceForm';

const initialAttendance: Attendance = {
  userId: 'user1',
  occupation: 'working',
  name: '山田太郎',
  part: 'Vn',
  attendances: [
    { dateId: 'd1', attendance: 'presence', remark: '' },
    { dateId: 'd2', attendance: 'presence', remark: '' },
  ],
  comment: '',
};

// ラジオの選択は親の状態で決まるため、アプリと同じく選んだ値を状態に反映する
const Harness = () => {
  const [attendance, setAttendance] = useState(initialAttendance);
  const handleChangeRadio = (dateId: string, value: AttendanceType) => {
    setAttendance((prev) => ({
      ...prev,
      attendances: prev.attendances.map((item) =>
        item.dateId === dateId ? { ...item, attendance: value } : item,
      ),
    }));
  };
  return (
    <AttendanceForm
      user={{ id: 'user1', email: 'user1@example.com' }}
      event={{
        id: 'e1',
        title: '定期演奏会',
        detail: '',
        dates: [
          { id: 'd1', day: '2026-12-05', time: '18:00' },
          { id: 'd2', day: '2026-12-12', time: '18:00' },
        ],
      }}
      parts={[{ id: 'p1', name: 'Vn' }]}
      programs={[]}
      attendances={[]}
      practice={{ locations: [], plans: [], remarks: [] }}
      isLoading={false}
      handleCreate={() => {}}
      handleUpdate={() => {}}
      handleRemove={() => {}}
      attendance={attendance}
      handleChangeAttendance={() => {}}
      handleChangeRemark={() => {}}
      handleChangeRadio={handleChangeRadio}
      role={{ userId: 'user1' }}
      handleChangeRole={() => {}}
      attendanceRef={{ current: null }}
      attendanceFormIsShown
      handleToggleAttendanceForm={() => {}}
    />
  );
};

const radiosOf = (dateId: string) =>
  Array.from(document.querySelectorAll<HTMLInputElement>(`input[name="attendance-${dateId}"]`));
const checkedValue = (dateId: string) => radiosOf(dateId).find((radio) => radio.checked)?.value;
const radio = (dateId: string, value: AttendanceType) =>
  radiosOf(dateId).find((item) => item.value === value)!;
const outlineOfLabel = (input: HTMLInputElement) =>
  getComputedStyle(input.closest('label')!).outlineStyle;

describe('AttendanceForm の出欠ラジオ（実ブラウザ）', () => {
  beforeEach(async () => {
    await page.viewport(1280, 800);
    await render(<Harness />);
  });

  it.each([
    ['→', '{ArrowRight}'],
    ['↓', '{ArrowDown}'],
  ])('%s キーで、出席 → 欠席 → 遅刻 → 早退 → 未定 の順に選択が移る', async (_, key) => {
    radio('d1', 'presence').focus();

    const values: (string | undefined)[] = [checkedValue('d1')];
    for (let i = 0; i < 4; i++) {
      await userEvent.keyboard(key);
      values.push(checkedValue('d1'));
    }
    expect(values).toEqual(['presence', 'absence', 'late', 'leavingEarly', 'undecided']);
    // 他の日付の選択は変わらない
    expect(checkedValue('d2')).toBe('presence');
  });

  it.skipIf(tabSkipsButtons)(
    'Tab では各日付の選択中のラジオにだけ止まり、同じ日付の他のラジオには止まらない',
    async () => {
      document.getElementById('attendance_name')!.focus();

      const focused = await focusedWhileTabbing('{Tab}', 4);
      // ラジオには id が無いため、ラジオは name と value、それ以外は id で見分ける
      expect(
        focused.map((element) =>
          element instanceof HTMLInputElement && element.type === 'radio'
            ? `${element.name}:${element.value}`
            : element.id,
        ),
      ).toEqual([
        'attendance-d1:presence',
        'attendance_remark-d1',
        'attendance-d2:presence',
        'attendance_remark-d2',
      ]);
    },
  );

  it.skipIf(tabSkipsButtons)('矢印キーで選び直したあとの Tab は、次の入力欄に進む', async () => {
    radio('d1', 'presence').focus();
    await userEvent.keyboard('{ArrowRight}{ArrowRight}');
    expect(checkedValue('d1')).toBe('late');

    await userEvent.keyboard('{Tab}');
    expect(document.activeElement?.id).toBe('attendance_remark-d1');
  });

  it.each([
    ['〇', 'presence'],
    ['×', 'absence'],
    ['遅刻', 'late'],
    ['早退', 'leavingEarly'],
    ['未定', 'undecided'],
  ] as const)('%s を押すと、それだけが選択され、選択中の見た目になる', async (_, value) => {
    const backgroundOf = (input: HTMLInputElement) =>
      getComputedStyle(input.closest('label')!).backgroundColor;
    // ラベルはマウスを乗せると、選択中かどうかに関係なく同じ色になる。色を読む前にマウスをラベルの外へ動かす
    const moveMouseAway = () =>
      userEvent.hover(page.getByRole('heading', { name: '出欠登録フォーム' }));
    // 初期値は全員「出席」なので、出席以外の選択肢を比べる相手にする
    const unselected = radio('d1', value === 'absence' ? 'late' : 'absence');
    await moveMouseAway();
    const unselectedBackground = backgroundOf(unselected);

    // 〇 / × は文字を視覚的に隠したラベルで、見えているのはラベルの枠なので、ラベルを押す
    await userEvent.click(page.elementLocator(radio('d1', value).closest('label')!));
    expect(checkedValue('d1')).toBe(value);
    expect(radiosOf('d1').filter((item) => item.checked)).toHaveLength(1);
    // ラジオ本体は隠しているため、選択中かどうかはラベルの背景色で見せている
    await moveMouseAway();
    expect(backgroundOf(radio('d1', value))).not.toBe(unselectedBackground);
    expect(backgroundOf(unselected)).toBe(unselectedBackground);
  });

  // WebKit は矢印キーで移ったラジオを :focus-visible にしない（Safari と同じ挙動で、リングは消え選択中の色だけが動く）。
  // この確認は Safari での手動確認に残す
  it.skipIf(server.browser === 'webkit')(
    'キーボードでフォーカスするとラベルにフォーカスリングが出て、マウスで押したときは出ない',
    async () => {
      await userEvent.click(page.elementLocator(radio('d1', 'late').closest('label')!));
      expect(outlineOfLabel(radio('d1', 'late'))).toBe('none');

      await userEvent.keyboard('{ArrowRight}');
      expect(document.activeElement).toBe(radio('d1', 'leavingEarly'));
      expect(outlineOfLabel(radio('d1', 'leavingEarly'))).toBe('solid');
    },
  );
});
