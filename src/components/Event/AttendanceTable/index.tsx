import React, { useCallback, useEffect, useMemo, useState } from 'react';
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

    // 過去日の出欠は非表示にする
    useEffect(() => {
      const targetIds = event.dates.filter((date) => isBefore(date.day));
      const targetCells = targetIds.reduce<HTMLElement[]>((acc, current) => {
        const cells = Array.from<HTMLElement>(
          document.querySelectorAll(`[data-columns="${current.id}"]`),
        );
        acc.push(...cells);
        return acc;
      }, []);
      targetCells.forEach((target) => {
        target.classList.add('isHidden');
      });
    }, [attendances, event.dates]);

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
