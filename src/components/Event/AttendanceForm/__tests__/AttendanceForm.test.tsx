// @vitest-environment jsdom
import { act } from 'react';
import type { Root } from 'react-dom/client';
import { createRoot } from 'react-dom/client';
import type { Attendance } from '../../../../redux/modules/app/attendance';
import { AttendanceForm } from '../AttendanceForm';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const attendance: Attendance = {
  userId: 'user1',
  occupation: 'working',
  name: '山田太郎',
  part: 'Vn',
  attendances: [
    { dateId: 'd1', attendance: 'presence', remark: '' },
    { dateId: 'd2', attendance: 'late', remark: '30分遅れ' },
  ],
  comment: '',
};

describe('AttendanceForm の出欠ラジオ', () => {
  let container: HTMLDivElement;
  let root: Root;
  const handleChangeRadio = vi.fn();

  const getRadios = (dateId: string) =>
    Array.from(container.querySelectorAll<HTMLInputElement>(`input[name="attendance-${dateId}"]`));
  const getLabelText = (input: HTMLInputElement) => input.closest('label')!.textContent;

  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
    act(() => {
      root.render(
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
        />,
      );
    });
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    vi.clearAllMocks();
  });

  it('日付ごとに 5 つの選択肢が同じグループ（name）になり、行をまたいで矢印キーで移動できる', () => {
    expect(getRadios('d1').map((radio) => radio.value)).toEqual([
      'presence',
      'absence',
      'late',
      'leavingEarly',
      'undecided',
    ]);
    expect(getRadios('d2')).toHaveLength(5);
  });

  it('登録済みの出欠が選択された状態で表示される', () => {
    expect(getRadios('d1').find((radio) => radio.checked)?.value).toBe('presence');
    expect(getRadios('d2').find((radio) => radio.checked)?.value).toBe('late');
  });

  it('アイコンで表示する 〇 / × にも、読み上げ用に「出席」「欠席」の名前が付いている', () => {
    const [presence, absence, late] = getRadios('d1');
    expect(getLabelText(presence)).toBe('出席');
    expect(getLabelText(absence)).toBe('欠席');
    expect(getLabelText(late)).toBe('遅刻');
  });

  it('選択肢を押すと、その日付と選んだ出欠が呼び出し側に伝わる', () => {
    const undecided = getRadios('d1').find((radio) => radio.value === 'undecided')!;
    act(() => {
      undecided.closest('label')!.click();
    });
    expect(handleChangeRadio).toHaveBeenCalledWith('d1', 'undecided');
  });

  it('自前の role="radio" ではなくネイティブの radio を使う', () => {
    expect([...getRadios('d1'), ...getRadios('d2')].every((input) => input.type === 'radio')).toBe(
      true,
    );
    expect(container.querySelector('[role="radio"], [role="radiogroup"]')).toBeNull();
  });
});
