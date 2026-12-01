import clsx from 'clsx';
import React from 'react';
import { getDayOfTheWeek } from '../../../libs/dayjs/getDayOfTheWeek';
import { isAttendanceInvalid } from '../../../libs/utils/isAttendanceInvalid';
import type { Attendance, AttendanceType } from '../../../redux/modules/app/attendance';
import type { Event } from '../../../redux/modules/app/event';
import type { Part } from '../../../redux/modules/app/part';
import type { Userdata } from '../../../redux/modules/app/user';
import type { ProgramItem } from '../../../redux/modules/app/program';
import type { PracticeItem } from '../../../redux/modules/domain/practice';
import { Badge } from '../../uiParts/Badge';
import { Heading } from '../../uiParts/Heading';
import { OptionalButton } from '../../uiParts/OptionalButton';
import { PrimaryButton } from '../../uiParts/PrimaryButton';
import { SecondaryButton } from '../../uiParts/SecondaryButton';
import { Sectioning } from '../../uiParts/Sectioning';
import styles from './index.module.scss';
import type { RoleItem } from '../../../redux/modules/app/role';

// 行の分け方は見た目だけのもので、矢印キーでは同じ name の 5 つ全体を移動できる
const ATTENDANCE_OPTION_ROWS: {
  value: AttendanceType;
  label: string;
  icon?: 'circle' | 'cross';
}[][] = [
  [
    { value: 'presence', label: '出席', icon: 'circle' },
    { value: 'absence', label: '欠席', icon: 'cross' },
  ],
  [
    { value: 'late', label: '遅刻' },
    { value: 'leavingEarly', label: '早退' },
    { value: 'undecided', label: '未定' },
  ],
];

type Props = {
  user: Userdata;
  event: Event;
  parts: Part[];
  programs: ProgramItem[];
  attendances: Attendance[];
  practice: PracticeItem;
  isLoading: boolean;
  handleCreate: (_e: React.MouseEvent<HTMLButtonElement, MouseEvent>) => void;
  handleUpdate: (_e: React.MouseEvent<HTMLButtonElement, MouseEvent>) => void;
  handleRemove: () => void;
  attendance: Attendance;
  handleChangeAttendance: (
    _e: React.ChangeEvent<HTMLSelectElement | HTMLInputElement | HTMLTextAreaElement>,
  ) => void;
  handleChangeRemark: (_dateId: string, _e: React.ChangeEvent<HTMLInputElement>) => void;
  handleChangeRadio: (_dateId: string, _attendance: AttendanceType) => void;
  role: RoleItem;
  handleChangeRole: (_e: React.ChangeEvent<HTMLInputElement>) => void;
  attendanceRef: React.MutableRefObject<HTMLHeadingElement | null>;
  attendanceFormIsShown: boolean;
  handleToggleAttendanceForm: () => void;
};
export const AttendanceForm: React.FC<Props> = React.memo(
  ({
    user,
    event,
    parts,
    programs,
    attendances,
    practice,
    isLoading,
    handleCreate,
    handleUpdate,
    handleRemove,
    attendance,
    handleChangeAttendance,
    handleChangeRemark,
    handleChangeRadio,
    role,
    handleChangeRole,
    attendanceRef,
    attendanceFormIsShown,
    handleToggleAttendanceForm,
  }) => {
    return (
      <Sectioning id="attendance_form">
        {attendanceFormIsShown && (
          <form className={styles.form}>
            <fieldset className={styles.fieldset}>
              <legend>
                <Heading level={3} label="出欠登録フォーム" ref={attendanceRef} />
              </legend>
              <div className={styles.remark}>
                遅刻・早退・未定の場合は、 遅刻・早退・未定詳細欄にコメントを記入ください
              </div>
              <div className={styles.inputWrapper}>
                <label htmlFor="attendance_occupation" className={styles.label}>
                  区分
                  <Badge type="required" />
                </label>
                <select
                  id="attendance_occupation"
                  name="occupation"
                  required
                  aria-required
                  disabled={isLoading}
                  value={attendance.occupation}
                  className={styles.select}
                  onChange={handleChangeAttendance}>
                  <option value="">選択して下さい</option>
                  <option value="working">社会人</option>
                  <option value="student">学生</option>
                </select>
              </div>
              <div className={styles.inputWrapper}>
                <label htmlFor="attendance_part" className={styles.label}>
                  パート
                  <Badge type="required" />
                </label>
                <select
                  id="attendance_part"
                  name="part"
                  required
                  aria-required
                  disabled={isLoading}
                  value={attendance.part}
                  className={styles.select}
                  onChange={handleChangeAttendance}>
                  <option value="">選択して下さい</option>
                  {parts.map((part) => (
                    <option key={part.id} value={part.name}>
                      {part.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className={styles.inputWrapper}>
                <label htmlFor="attendance_name" className={styles.label}>
                  名前
                  <Badge type="required" />
                </label>
                <input
                  type="text"
                  id="attendance_name"
                  name="name"
                  required
                  aria-required
                  maxLength={30}
                  placeholder="フルネームを入力下さい"
                  autoComplete="name"
                  disabled={isLoading}
                  value={attendance.name}
                  className={clsx(styles.input, styles.text)}
                  onChange={handleChangeAttendance}
                />
              </div>
              <ul className={styles.list}>
                {event.dates.map((date) => {
                  const item = attendance.attendances.find((attend) => attend.dateId === date.id);
                  return (
                    <li key={date.id}>
                      <fieldset className={styles.fieldset}>
                        <legend>
                          <span className={styles.label}>
                            {date.day}
                            {getDayOfTheWeek(date.day)} {date.time}[
                            {practice.plans.find((plan) => plan.dateId === date.id)?.category}]
                          </span>
                        </legend>
                        <div className={styles.radiogroup}>
                          <Badge type="required" />
                          <div className={styles.radiogroupInner}>
                            {ATTENDANCE_OPTION_ROWS.map((row) => (
                              <div key={row[0].value} className={styles.radioRow}>
                                {row.map((option) => (
                                  <label
                                    key={option.value}
                                    className={clsx(
                                      styles.radio,
                                      option.icon && styles[option.icon],
                                    )}>
                                    <input
                                      type="radio"
                                      name={`attendance-${date.id}`}
                                      value={option.value}
                                      required
                                      disabled={isLoading}
                                      checked={item?.attendance === option.value}
                                      className={styles.radioInput}
                                      onChange={() => handleChangeRadio(date.id, option.value)}
                                    />
                                    <span className={clsx(option.icon && styles.visuallyHidden)}>
                                      {option.label}
                                    </span>
                                  </label>
                                ))}
                              </div>
                            ))}
                          </div>
                        </div>
                        <div className={styles.inputWrapper}>
                          <label htmlFor={`attendance_remark-${date.id}`} className={styles.label}>
                            遅刻・早退・未定詳細
                            <Badge type="optional" />
                          </label>
                          <input
                            type="text"
                            id={`attendance_remark-${date.id}`}
                            name="remark"
                            autoComplete="off"
                            maxLength={40}
                            disabled={isLoading}
                            value={item?.remark || ''}
                            className={clsx(styles.input, styles.text)}
                            onChange={(e) => handleChangeRemark(date.id, e)}
                          />
                        </div>
                      </fieldset>
                    </li>
                  );
                })}
              </ul>
              <div className={styles.inputWrapper}>
                <label htmlFor="attendance_comment" className={styles.label}>
                  その他コメント
                  <Badge type="optional" />
                </label>
                <textarea
                  name="comment"
                  id="attendance_comment"
                  maxLength={200}
                  disabled={isLoading}
                  value={attendance.comment}
                  className={clsx(styles.input, styles.textarea)}
                  onChange={handleChangeAttendance}
                />
              </div>
              {programs.length > 0 && (
                <fieldset className={styles.fieldset}>
                  <legend>
                    <Heading level={4} label="各曲パート(1st,2ndなど) ※管打楽器は必須" />
                  </legend>
                  <ul className={styles.list}>
                    {programs.map((program) => (
                      <li key={program.id} className={styles.programItem}>
                        <label htmlFor={program.id} className={styles.label}>
                          {program.name}
                        </label>
                        <input
                          type="text"
                          name={program.id}
                          id={program.id}
                          value={role[program.id] ?? ''}
                          onChange={handleChangeRole}
                          className={clsx(styles.input, styles.text)}
                        />
                      </li>
                    ))}
                  </ul>
                </fieldset>
              )}
            </fieldset>
            <PrimaryButton
              type="submit"
              label={
                attendances.some((item) => item.userId === attendance.userId)
                  ? '出欠の更新'
                  : '出欠の作成'
              }
              disabled={isLoading || isAttendanceInvalid(attendance)}
              handleClick={
                attendances.some((item) => item.userId === attendance.userId)
                  ? handleUpdate
                  : handleCreate
              }
            />
            <SecondaryButton
              label="キャンセル"
              disabled={isLoading}
              handleClick={handleToggleAttendanceForm}
            />
            {attendances.some((item) => item.userId === attendance.userId) && (
              <OptionalButton label="削除" disabled={isLoading} handleClick={handleRemove} />
            )}
          </form>
        )}
        {/* すでに出欠作成済のユーザには表示しない */}
        {!attendanceFormIsShown && !attendances.some((item) => item.userId === user?.id) && (
          <PrimaryButton
            type="button"
            label="出欠作成"
            disabled={isLoading}
            handleClick={handleToggleAttendanceForm}
          />
        )}
      </Sectioning>
    );
  },
);
