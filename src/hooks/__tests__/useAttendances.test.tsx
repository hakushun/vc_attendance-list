// @vitest-environment jsdom
import { act } from 'react';
import type { Root } from 'react-dom/client';
import { createRoot } from 'react-dom/client';
import { Provider } from 'react-redux';
import { updateAttendance } from '../../libs/firestore/crudAttendance';
import type { Attendance } from '../../redux/modules/app/attendance';
import { focusAttendance } from '../../redux/modules/app/attendance';
import { auth } from '../../redux/modules/app/user';
import { subscribeEvents } from '../../redux/modules/domain/events';
import { initStore } from '../../redux/store';
import { useAttendances } from '../useAttendances';

// 出欠の購読と保存は Firestore に触れるため差し替え、保存に渡された内容だけを確かめる
vi.mock('firebase/firestore', () => ({
  getFirestore: vi.fn(),
  collection: vi.fn(),
  doc: vi.fn(),
  onSnapshot: vi.fn(() => () => {}),
}));
vi.mock('../../libs/firestore/crudAttendance', () => ({
  createAttendance: vi.fn(async () => {}),
  updateAttendance: vi.fn(async () => {}),
  removeAttendance: vi.fn(async () => {}),
}));
vi.mock('../../libs/firestore/crudRole', () => ({
  createRole: vi.fn(async () => {}),
  updateRole: vi.fn(async () => {}),
  removeRole: vi.fn(async () => {}),
}));

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe('useAttendances の保存', () => {
  it('フォームを開いている間にイベントの日付が変わっていたら、保存する出欠を最新の日付にそろえる', async () => {
    const store = initStore();
    store.dispatch(auth({ id: 'u1', email: 'u1@example.com' }));
    // フォームを開いた時点の出欠（d1・d2 の 2 日分）
    const staleAttendance: Attendance = {
      userId: 'u1',
      occupation: 'working',
      name: '山田',
      part: 'Vn',
      comment: '',
      attendances: [
        { dateId: 'd1', attendance: 'late', remark: '30分遅れ' },
        { dateId: 'd2', attendance: 'absence', remark: '' },
      ],
    };
    store.dispatch(focusAttendance(staleAttendance));
    // その後、管理者が d2 を削除して d3 を追加した
    store.dispatch(
      subscribeEvents([
        {
          id: 'e1',
          title: '定期演奏会',
          detail: '',
          dates: [
            { id: 'd1', day: '2999-12-05', time: '18:00' },
            { id: 'd3', day: '2999-12-19', time: '18:00' },
          ],
        },
      ]),
    );

    let handleUpdate: ReturnType<typeof useAttendances>['handleUpdate'] = () => {};
    const Probe = () => {
      ({ handleUpdate } = useAttendances('e1'));
      return null;
    };
    const container = document.createElement('div');
    const root: Root = createRoot(container);
    act(() => {
      root.render(
        <Provider store={store}>
          <Probe />
        </Provider>,
      );
    });

    await act(async () => {
      handleUpdate({ preventDefault: () => {} } as React.MouseEvent<HTMLButtonElement, MouseEvent>);
    });

    expect(vi.mocked(updateAttendance)).toHaveBeenCalledWith({
      eventId: 'e1',
      attendance: {
        ...staleAttendance,
        attendances: [
          { dateId: 'd1', attendance: 'late', remark: '30分遅れ' },
          { dateId: 'd3', attendance: 'presence', remark: '' },
        ],
      },
    });
    act(() => root.unmount());
  });
});
