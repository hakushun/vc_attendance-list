import { Provider } from 'react-redux';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import type { Attendance } from '../../redux/modules/app/attendance';
import { focusAttendance } from '../../redux/modules/app/attendance';
import { initStore } from '../../redux/store';
import { useAppDispatch } from '../useAppDispatch';
import { useShow } from '../useShow';

// store は Firebase を使う thunk を読み込み、初期化で process.env を参照するためブラウザでは読み込めない。この確認に Firebase は要らないので差し替える
vi.mock('../../libs/firebase/initFirebase', () => ({ auth: {}, db: {}, default: () => {} }));

const attendance: Attendance = {
  userId: 'user1',
  occupation: 'working',
  name: '山田太郎',
  part: 'Vn',
  attendances: [],
  comment: '',
};

// アプリと同じく、出欠表より上にフォームが現れ、出欠表の中の自分の名前から開く並びにする
const Page = () => {
  const dispatch = useAppDispatch();
  const { attendanceRef, attendanceFormIsShown } = useShow();
  return (
    <>
      <div style={{ height: 300 }} />
      {attendanceFormIsShown && (
        <section>
          <h3 ref={attendanceRef} tabIndex={-1}>
            出欠登録フォーム
          </h3>
          <div style={{ height: 1000 }} />
        </section>
      )}
      <div style={{ height: 1500 }} />
      <button type="button" onClick={() => dispatch(focusAttendance(attendance))}>
        山田太郎
      </button>
      <div style={{ height: 1500 }} />
    </>
  );
};

const isInViewport = (element: Element) => {
  const { top, bottom } = element.getBoundingClientRect();
  return top >= 0 && bottom <= window.innerHeight;
};

describe('useShow の出欠フォームの表示（実ブラウザ）', () => {
  beforeEach(async () => {
    await page.viewport(390, 660);
  });

  it('下にスクロールした先で自分の名前を押すと、上に現れた出欠フォームの見出しが画面に入り、フォーカスされる', async () => {
    await render(
      <Provider store={initStore()}>
        <Page />
      </Provider>,
    );
    const button = page.getByRole('button', { name: '山田太郎' });
    button.element().scrollIntoView({ block: 'center' });

    await userEvent.click(button);

    const heading = page.getByRole('heading', { name: '出欠登録フォーム' });
    await expect.element(heading).toHaveFocus();
    await expect.poll(() => isInViewport(heading.element())).toBe(true);
  });
});
