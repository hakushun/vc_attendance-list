import { getStringDate } from '../getStringDate';

describe('getStringDate', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('日付を YYYY-MM-DD の形にし、月と日を 2 桁に揃える', () => {
    expect(getStringDate('2026-03-05')).toBe('2026-03-05');
    expect(getStringDate(new Date('2026-12-31T12:00:00+09:00').getTime())).toBe('2026-12-31');
  });
  it('日本時間の 0 時台は、UTC では前日でも日本の日付になる', () => {
    expect(getStringDate(new Date('2026-12-01T00:30:00+09:00').getTime())).toBe('2026-12-01');
  });
  it('引数が無いときは今日の日付になる', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-01T08:00:00+09:00'));
    expect(getStringDate()).toBe('2026-12-01');
  });
});
