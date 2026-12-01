import React, { useCallback, useMemo, useState } from 'react';
import { useAttendance } from '../../../hooks/useAttendance';
import { useProgram } from '../../../hooks/useProgram';
import { isBefore } from '../../../libs/dayjs/isBefore';
import { getSelectedPartNames } from '../../../libs/utils/getSelectedPartNames';
import type { Attendance } from '../../../redux/modules/app/attendance';
import type { Event } from '../../../redux/modules/app/event';
import type { Part } from '../../../redux/modules/app/part';
import type { ProgramItem } from '../../../redux/modules/app/program';
import type { RoleItem } from '../../../redux/modules/app/role';
import type { Userdata } from '../../../redux/modules/app/user';
import type { PracticeItem } from '../../../redux/modules/domain/practice';
import { Loading } from '../../uiParts/Loading';
import { AttendanceTable as Presentational } from './AttendanceTable';

type Props = {
  user: Userdata;
  event: Event;
  attendances: Attendance[];
  parts: Part[];
  isLoading: boolean;
  handleFocusPractice: (_id: string) => void;
  programs: ProgramItem[];
  roles: RoleItem[];
  practice: PracticeItem;
};
const AttendanceTableForEvent: React.FC<Props> = React.memo(
  ({
    user,
    event,
    attendances,
    parts,
    isLoading,
    handleFocusPractice,
    programs,
    roles,
    practice,
  }) => {
    const { handleFocusAttendance } = useAttendance();
    const { selectedId, handleFocusProgram } = useProgram();
    // 表示の絞り込みは出欠表の中だけで使い、リロードで全表示に戻す仕様のため redux や storage には置かない
    const [selectedNames, setSelectedNames] = useState<string[]>([]);
    const selectedPartNames = useMemo(
      () => getSelectedPartNames(selectedNames, parts),
      [selectedNames, parts],
    );

    const handleTogglePart = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
      const { value, checked } = e.target;
      setSelectedNames((prev) =>
        checked ? [...prev, value] : prev.filter((name) => name !== value),
      );
    }, []);

    const handleShowAllParts = useCallback(() => {
      setSelectedNames([]);
    }, []);

    // ハイライトは見ている人の手元だけの目印で、パートの絞り込みと同じくリロードで消える仕様のため redux や storage には置かない
    const [highlightedUserIds, setHighlightedUserIds] = useState<ReadonlySet<string>>(new Set());

    const handleToggleHighlight = useCallback((userId: string) => {
      setHighlightedUserIds((prev) => {
        const next = new Set(prev);
        if (next.has(userId)) {
          next.delete(userId);
        } else {
          next.add(userId);
        }
        return next;
      });
    }, []);

    // 隠した列は、セルに直接 class を付けずに状態で持つ。直接付けると、押したあとに描画された行（あとから届いた
    // 出欠や、リアルタイムで増えた行）には付かない。過去の日付の列は、全列表示を押すまで隠す
    const [hiddenDateIds, setHiddenDateIds] = useState<ReadonlySet<string>>(new Set());
    const [showsPastDates, setShowsPastDates] = useState(false);
    const hiddenColumns = useMemo(() => {
      const pastDateIds = showsPastDates
        ? []
        : event.dates.filter((date) => isBefore(date.day)).map((date) => date.id);
      return new Set([...hiddenDateIds, ...pastDateIds]);
    }, [event.dates, hiddenDateIds, showsPastDates]);

    const handleHideColumn = useCallback((dateId: string) => {
      setHiddenDateIds((prev) => new Set(prev).add(dateId));
    }, []);

    const handleShowAllColumns = useCallback(() => {
      setHiddenDateIds(new Set());
      setShowsPastDates(true);
    }, []);

    if (isLoading) return <Loading />;

    return (
      <Presentational
        user={user}
        event={event}
        attendances={attendances}
        parts={parts}
        selectedPartNames={selectedPartNames}
        handleTogglePart={handleTogglePart}
        handleShowAllParts={handleShowAllParts}
        highlightedUserIds={highlightedUserIds}
        handleToggleHighlight={handleToggleHighlight}
        hiddenColumns={hiddenColumns}
        handleHideColumn={handleHideColumn}
        handleShowAllColumns={handleShowAllColumns}
        handleFocusPractice={handleFocusPractice}
        programs={programs}
        roles={roles}
        practice={practice}
        handleFocusAttendance={handleFocusAttendance}
        selectedId={selectedId}
        handleFocusProgram={handleFocusProgram}
      />
    );
  },
);

// イベントを移っても同じコンポーネントが使い回されると、パートの絞り込みやハイライトが前のイベントのまま残り、
// 同じ人がいれば別のイベントでもハイライトされてしまう。イベントごとに作り直して、これらの状態を初期化する
export const AttendanceTable: React.FC<Props> = (props) => (
  <AttendanceTableForEvent key={props.event.id} {...props} />
);
