import clsx from 'clsx';
import React, { useId } from 'react';
import { getDayOfTheWeek } from '../../../libs/dayjs/getDayOfTheWeek';
import { convertAttendance } from '../../../libs/utils/convertAttendance';
import { convertOccuoation } from '../../../libs/utils/convertOccupation';
import { getRoleValue } from '../../../libs/utils/getRoleValue';
import { isPartShown } from '../../../libs/utils/getSelectedPartNames';
import { exportToExcel } from '../../../libs/xlsx/exportToExcel';
import type { Attendance } from '../../../redux/modules/app/attendance';
import type { Event } from '../../../redux/modules/app/event';
import type { Part } from '../../../redux/modules/app/part';
import type { ProgramItem } from '../../../redux/modules/app/program';
import type { RoleItem } from '../../../redux/modules/app/role';
import type { Userdata } from '../../../redux/modules/app/user';
import type { PracticeItem } from '../../../redux/modules/domain/practice';
import { Heading } from '../../uiParts/Heading';
import { OptionalButton } from '../../uiParts/OptionalButton';
import { Sectioning } from '../../uiParts/Sectioning';
import { TernaryButton } from '../../uiParts/TernaryButton';
import styles from './index.module.scss';

type Props = {
  user: Userdata;
  event: Event;
  attendances: Attendance[];
  parts: Part[];
  selectedPartNames: string[];
  handleTogglePart: (_e: React.ChangeEvent<HTMLInputElement>) => void;
  handleShowAllParts: () => void;
  highlightedUserIds: ReadonlySet<string>;
  handleToggleHighlight: (_userId: string) => void;
  hiddenColumns: ReadonlySet<string>;
  handleHideColumn: (_dateId: string) => void;
  handleShowAllColumns: () => void;
  handleFocusPractice: (_id: string) => void;
  programs: ProgramItem[];
  roles: RoleItem[];
  practice: PracticeItem;
  handleFocusAttendance: (
    _e: React.MouseEvent<HTMLButtonElement, MouseEvent>,
    _item: Attendance,
  ) => void;
  selectedId: string;
  handleFocusProgram: (_e: React.ChangeEvent<HTMLSelectElement>) => void;
};
export const AttendanceTable: React.FC<Props> = React.memo(
  ({
    user,
    event,
    attendances,
    parts,
    selectedPartNames,
    handleTogglePart,
    handleShowAllParts,
    highlightedUserIds,
    handleToggleHighlight,
    hiddenColumns,
    handleHideColumn,
    handleShowAllColumns,
    handleFocusPractice,
    programs,
    roles,
    practice,
    handleFocusAttendance,
    selectedId,
    handleFocusProgram,
  }) => {
    const partFilterId = useId();
    const remarkIdPrefix = useId();
    const selectedCount = selectedPartNames.length;
    // isHidden は global.scss の class。export（SheetJS）も非表示のセルを読むため、class で隠す方式は変えない
    const hiddenClass = (dateId: string) => hiddenColumns.has(dateId) && 'isHidden';

    return (
      <Sectioning id="attendance_table">
        <Heading level={3} label={`${event.title}の出欠表`} />
        <ul className={styles.remarks}>
          <li>※出欠作成後の編集は、名前を選択してください</li>
          <li>※練習場所・内容の確認は、日付を選択してください</li>
        </ul>
        <div className={styles.wrapper}>
          <table id="xlsx_table" className={styles.table}>
            <thead className={styles.thead}>
              <tr>
                <td
                  className={clsx(
                    styles.cell,
                    styles.controller,
                    styles.narrow,
                    styles.button,
                    styles.stickyPart,
                  )}>
                  <OptionalButton label="export" disabled={false} handleClick={exportToExcel} />
                </td>
                <td
                  className={clsx(
                    styles.cell,
                    styles.controller,
                    styles.button,
                    styles.stickyName,
                  )}>
                  <TernaryButton
                    label="全列表示"
                    disabled={false}
                    handleClick={handleShowAllColumns}
                  />
                </td>
                <td className={clsx(styles.cell, styles.controller)} />
                {event.dates.map((date) => (
                  <td
                    key={date.id}
                    className={clsx(
                      styles.cell,
                      styles.controller,
                      styles.button,
                      hiddenClass(date.id),
                    )}
                    data-columns={date.id}>
                    <TernaryButton
                      label="列の非表示"
                      disabled={false}
                      handleClick={() => handleHideColumn(date.id)}
                    />
                  </td>
                ))}
                <td className={clsx(styles.cell, styles.controller, styles.wide)} />
                <td className={clsx(styles.cell, styles.controller, styles.narrow)} />
              </tr>
              <tr>
                <th className={clsx(styles.cell, styles.head, styles.narrow, styles.stickyPart)}>
                  {/* export はこのセルの文字列をそのまま書き出すため、▾ や選択数は CSS の ::after で表示して文字列に含めない */}
                  <button
                    type="button"
                    popoverTarget={partFilterId}
                    className={styles.partFilterTrigger}
                    data-count={selectedCount}
                    aria-label={
                      selectedCount > 0 ? `パート（${selectedCount}件選択中）` : 'パート'
                    }>
                    パート
                  </button>
                </th>
                <th className={clsx(styles.cell, styles.head, styles.stickyName)}>名前</th>
                <th className={clsx(styles.cell, styles.head)}>
                  <select
                    name="role_program"
                    value={selectedId}
                    className={styles.select}
                    onChange={handleFocusProgram}>
                    <option value="">乗り番</option>
                    {programs.map((program) => (
                      <option key={program.id} value={program.id}>
                        {program.name}
                      </option>
                    ))}
                  </select>
                </th>
                {event.dates.map((date) => (
                  <th
                    key={date.id}
                    className={clsx(styles.cell, styles.head, styles.medium, hiddenClass(date.id))}
                    data-columns={date.id}>
                    <div className={styles.actionWrapper}>
                      <button
                        type="button"
                        className={styles.action}
                        onClick={(e) => {
                          // Safari はクリックしたボタンにフォーカスを移さず、練習詳細を閉じたときの戻り先にならないため自分でフォーカスする
                          e.currentTarget.focus();
                          handleFocusPractice(date.id);
                        }}>
                        <div>
                          {date.day}
                          {getDayOfTheWeek(date.day)}
                        </div>
                        <div>{date.time}</div>
                        <div>
                          {practice.plans.find((plan) => plan.dateId === date.id)?.category}
                        </div>
                      </button>
                    </div>
                  </th>
                ))}
                <th className={clsx(styles.cell, styles.head, styles.wide)}>コメント</th>
                <th className={clsx(styles.cell, styles.head, styles.narrow)}>区分</th>
              </tr>
            </thead>
            <tbody>
              {attendances.map((attendance) => {
                const isHighlighted = highlightedUserIds.has(attendance.userId);
                return (
                  // 絞り込んだ行を描画しない方式にしない。export は表の DOM を読み、絞り込みに関係なく全員分を出力するため、hidden で隠して DOM に残す。
                  // ハイライトはマウス専用の補助機能とし、キーボード用の切り替えボタンは置かない（名前の横にアイコンを並べると名前が読みにくくなるため）
                  <tr
                    key={attendance.userId}
                    hidden={!isPartShown(attendance.part, selectedPartNames)}
                    className={clsx(isHighlighted && styles.highlighted)}
                    onClick={() => handleToggleHighlight(attendance.userId)}>
                    <td
                      className={clsx(styles.cell, styles.body, styles.narrow, styles.stickyPart)}>
                      {attendance.part}
                    </td>
                    <td className={clsx(styles.cell, styles.body, styles.stickyName)}>
                      {user?.id === attendance.userId ? (
                        <button
                          type="button"
                          className={styles.action}
                          onClick={(e) => handleFocusAttendance(e, attendance)}>
                          {attendance.name}
                        </button>
                      ) : (
                        attendance.name
                      )}
                    </td>
                    <td className={clsx(styles.cell, styles.body)}>
                      {getRoleValue(roles, attendance.userId, selectedId)}
                    </td>
                    {attendance.attendances.map((item) => {
                      const remarkId = `${remarkIdPrefix}-${attendance.userId}-${item.dateId}`;
                      return (
                        <td
                          key={item.dateId}
                          className={clsx(
                            styles.cell,
                            styles.body,
                            styles.medium,
                            hiddenClass(item.dateId),
                          )}
                          data-columns={item.dateId}>
                          {item.remark ? (
                            <>
                              <button
                                type="button"
                                popoverTarget={remarkId}
                                className={styles.action}
                                // 備考を開くだけで行のハイライトが切り替わらないよう、行に伝えない
                                onClick={(e) => e.stopPropagation()}>
                                {convertAttendance(item.attendance)}
                              </button>
                              {/* export はセルの文字列を書き出し、備考も出欠の記号に続けて出力している。table の外に出すと export の内容が変わるため、セルの中に置く */}
                              <div id={remarkId} popover="auto" className={styles.remark}>
                                {item.remark}
                              </div>
                            </>
                          ) : (
                            convertAttendance(item.attendance)
                          )}
                        </td>
                      );
                    })}
                    <td className={clsx(styles.cell, styles.body, styles.wide)}>
                      {attendance.comment}
                    </td>
                    <td className={clsx(styles.cell, styles.body, styles.narrow)}>
                      {convertOccuoation(attendance.occupation)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {/* table の中に置くと export されるセルにチェックボックスのラベルが混ざるため、table の外に置く */}
        <div id={partFilterId} popover="auto" className={styles.partFilterPanel}>
          <fieldset className={styles.partFilterFieldset}>
            <legend className={styles.partFilterLegend}>表示するパート</legend>
            {parts.map((part) => (
              <label key={part.id} className={styles.partFilterOption}>
                <input
                  type="checkbox"
                  value={part.name}
                  checked={selectedPartNames.includes(part.name)}
                  onChange={handleTogglePart}
                />
                {part.name}
              </label>
            ))}
          </fieldset>
          <button
            type="button"
            className={styles.partFilterReset}
            disabled={selectedCount === 0}
            onClick={handleShowAllParts}>
            すべて表示
          </button>
        </div>
      </Sectioning>
    );
  },
);
