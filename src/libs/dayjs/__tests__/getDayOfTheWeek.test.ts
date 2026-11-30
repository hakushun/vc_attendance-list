import { getDayOfTheWeek } from '../getDayOfTheWeek';

describe('getDayOfTheWeek', () => {
  it.each([
    ['2026-11-29', '(日)'],
    ['2026-11-30', '(月)'],
    ['2026-12-01', '(火)'],
    ['2026-12-02', '(水)'],
    ['2026-12-03', '(木)'],
    ['2026-12-04', '(金)'],
    ['2026-12-05', '(土)'],
  ])('%s は %s', (date, expected) => {
    expect(getDayOfTheWeek(date)).toBe(expected);
  });
  it('日本時間の 0 時台は、UTC では前日でも日本の曜日になる', () => {
    expect(getDayOfTheWeek(new Date('2026-12-01T00:30:00+09:00').getTime())).toBe('(火)');
  });
});
