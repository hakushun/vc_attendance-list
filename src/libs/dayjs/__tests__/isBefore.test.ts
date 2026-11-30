import { isBefore } from '../isBefore';

describe('isBefore', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  describe.each([
    ['当日の 0:00 直後', '2026-12-01T00:00:01+09:00'],
    ['当日の昼', '2026-12-01T12:00:00+09:00'],
    ['当日の 23:59', '2026-12-01T23:59:59+09:00'],
  ])('今日が 2026-12-01（%s）のとき', (_, now) => {
    beforeEach(() => {
      vi.useFakeTimers();
      vi.setSystemTime(new Date(now));
    });

    it('前日は過去になる', () => {
      expect(isBefore('2026-11-30')).toBe(true);
    });
    it('当日は過去にならない', () => {
      expect(isBefore('2026-12-01')).toBe(false);
    });
    it('翌日は過去にならない', () => {
      expect(isBefore('2026-12-02')).toBe(false);
    });
  });

  it('月や年をまたいでも、日付の前後で判定する', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2027-01-01T00:00:01+09:00'));
    expect(isBefore('2026-12-31')).toBe(true);
    expect(isBefore('2027-01-01')).toBe(false);
  });
});
