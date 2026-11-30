import { alignAttendanceItems } from '../alignAttendanceItems';

const dates = [
  { id: 'd1', day: '2999-12-05', time: '18:00' },
  { id: 'd2', day: '2999-12-12', time: '18:00' },
  { id: 'd3', day: '2999-12-19', time: '18:00' },
];

describe('alignAttendanceItems', () => {
  it('回答済みの出欠は、イベントの日付の順に並び替えて残す', () => {
    expect(
      alignAttendanceItems(
        [
          { dateId: 'd3', attendance: 'absence', remark: '' },
          { dateId: 'd1', attendance: 'late', remark: '30分遅れ' },
          { dateId: 'd2', attendance: 'undecided', remark: '' },
        ],
        dates,
      ),
    ).toEqual([
      { dateId: 'd1', attendance: 'late', remark: '30分遅れ' },
      { dateId: 'd2', attendance: 'undecided', remark: '' },
      { dateId: 'd3', attendance: 'absence', remark: '' },
    ]);
  });

  it('回答の無い日付は「出席」で埋める', () => {
    expect(
      alignAttendanceItems([{ dateId: 'd2', attendance: 'absence', remark: '' }], dates),
    ).toEqual([
      { dateId: 'd1', attendance: 'presence', remark: '' },
      { dateId: 'd2', attendance: 'absence', remark: '' },
      { dateId: 'd3', attendance: 'presence', remark: '' },
    ]);
  });

  it('イベントから削除された日付の回答は除く', () => {
    expect(
      alignAttendanceItems(
        [
          { dateId: 'd1', attendance: 'absence', remark: '' },
          { dateId: 'removed', attendance: 'late', remark: '' },
        ],
        dates.slice(0, 1),
      ),
    ).toEqual([{ dateId: 'd1', attendance: 'absence', remark: '' }]);
  });
});
