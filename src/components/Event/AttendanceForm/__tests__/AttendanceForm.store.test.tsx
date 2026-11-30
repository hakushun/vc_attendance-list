// @vitest-environment jsdom
import { act } from 'react';
import type { Root } from 'react-dom/client';
import { createRoot } from 'react-dom/client';
import { Provider } from 'react-redux';
import { useAttendance } from '../../../../hooks/useAttendance';
import type { Event } from '../../../../redux/modules/app/event';
import { initiateAttendance, selectAttendance } from '../../../../redux/modules/app/attendance';
import { initStore } from '../../../../redux/store';
import { AttendanceForm } from '../AttendanceForm';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const event: Event = {
  id: 'e1',
  title: '定期演奏会',
  detail: '',
  dates: [
    { id: 'd1', day: '2999-12-05', time: '18:00' },
    { id: 'd2', day: '2999-12-12', time: '18:00' },
  ],
};

// 出欠フォームを実際の useAttendance と store につなぎ、押した選択肢が出欠の状態に反映されるところまでを確かめる
const ConnectedForm = () => {
  const { attendance, handleChangeRadio } = useAttendance();
  return (
    <AttendanceForm
      user={{ id: 'user1', email: 'user1@example.com' }}
      event={event}
      parts={[]}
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

describe('出欠フォームと store の連携', () => {
  let container: HTMLDivElement;
  let root: Root;
  let store: ReturnType<typeof initStore>;

  const getRadio = (dateId: string, value: string) =>
    container.querySelector<HTMLInputElement>(
      `input[name="attendance-${dateId}"][value="${value}"]`,
    )!;
  const getStoredAttendance = (dateId: string) =>
    selectAttendance(store.getState()).attendances.find((item) => item.dateId === dateId)
      ?.attendance;

  beforeEach(() => {
    store = initStore();
    store.dispatch(initiateAttendance(event));
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
    act(() => {
      root.render(
        <Provider store={store}>
          <ConnectedForm />
        </Provider>,
      );
    });
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
  });

  it('選択肢を押すと、その日付の出欠だけが押したものに変わり、選択状態の表示も追従する', () => {
    act(() => {
      getRadio('d1', 'late').closest('label')!.click();
    });

    expect(getStoredAttendance('d1')).toBe('late');
    expect(getStoredAttendance('d2')).toBe('presence');
    expect(getRadio('d1', 'late').checked).toBe(true);
    expect(getRadio('d1', 'presence').checked).toBe(false);
  });
});
