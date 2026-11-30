import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight, X } from 'lucide-react';
import type { LanguageCode } from '../types';
import { formatReadableDate } from '../utils/formatters';
import {
  FATEHA_FUTURE_DATE_ERROR,
  getIstTodayDateStr,
  INVALID_DATE_FORMAT_ERROR,
  isValidCalendarDate,
  NON_FATEHA_PAST_DATE_ERROR,
} from '../utils/eventDateValidation';

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

const WEEKDAY_HEADERS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

export interface RestrictedDatePickerProps {
  id?: string;
  label?: string;
  required?: boolean;
  value: string;
  onChange: (nextValue: string) => void;
  minDate?: string;
  secondaryMinDate?: string;
  maxDate?: string;
  todayDateStr?: string;
  lang?: LanguageCode;
  placeholder?: string;
  allowClear?: boolean;
  disabled?: boolean;
  minDateErrorMessage?: string;
  secondaryMinDateErrorMessage?: string;
  maxDateErrorMessage?: string;
  externalError?: string | null;
  helperText?: string;
  className?: string;
  inputClassName?: string;
  inputTestId?: string;
}

function getEffectiveMinDate(minDate?: string, secondaryMinDate?: string): string | undefined {
  const validMin = minDate && isValidCalendarDate(minDate) ? minDate : undefined;
  const validSecondary =
    secondaryMinDate && isValidCalendarDate(secondaryMinDate) ? secondaryMinDate : undefined;
  if (validMin && validSecondary) {
    return validMin >= validSecondary ? validMin : validSecondary;
  }
  return validMin || validSecondary;
}

function parseMonthYear(
  candidate: string | undefined,
  fallback: string
): { year: number; month: number } {
  const source = candidate && isValidCalendarDate(candidate) ? candidate : fallback;
  const [y, m] = source.split('-').map(Number);
  return {
    year: Number.isInteger(y) ? y : 2026,
    month: Number.isInteger(m) ? m : 1,
  };
}

function getDaysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

function getFirstWeekdayOfMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month - 1, 1)).getUTCDay();
}

function toYyyyMmDd(year: number, month: number, day: number): string {
  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(
    2,
    '0'
  )}`;
}

export function RestrictedDatePicker({
  id,
  label,
  required = false,
  value,
  onChange,
  minDate,
  secondaryMinDate,
  maxDate,
  todayDateStr,
  lang = 'en',
  placeholder = 'YYYY-MM-DD',
  allowClear = false,
  disabled = false,
  minDateErrorMessage = NON_FATEHA_PAST_DATE_ERROR,
  secondaryMinDateErrorMessage,
  maxDateErrorMessage = FATEHA_FUTURE_DATE_ERROR,
  externalError,
  helperText,
  className = '',
  inputClassName = '',
  inputTestId,
}: RestrictedDatePickerProps) {
  const generatedId = useId();
  const inputId = id || generatedId;
  const todayIst = todayDateStr && isValidCalendarDate(todayDateStr) ? todayDateStr : getIstTodayDateStr();
  const validMax = maxDate && isValidCalendarDate(maxDate) ? maxDate : undefined;
  const effectiveMin = getEffectiveMinDate(minDate, secondaryMinDate);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [touched, setTouched] = useState(false);

  const initialView = parseMonthYear(value, todayIst);
  const [viewYear, setViewYear] = useState<number>(initialView.year);
  const [viewMonth, setViewMonth] = useState<number>(initialView.month);

  useEffect(() => {
    if (value && isValidCalendarDate(value)) {
      const next = parseMonthYear(value, todayIst);
      setViewYear(next.year);
      setViewMonth(next.month);
    }
  }, [value, todayIst]);

  useEffect(() => {
    if (!isOpen) return;
    const handlePointerDown = (e: PointerEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsOpen(false);
      }
    };
    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  const inlineValidationError = useMemo(() => {
    const trimmed = (value || '').trim();
    if (!trimmed) return null;
    if (trimmed.length < 10 && !touched) return null;
    if (!isValidCalendarDate(trimmed)) {
      return INVALID_DATE_FORMAT_ERROR;
    }
    if (minDate && isValidCalendarDate(minDate) && trimmed < minDate) {
      return minDateErrorMessage;
    }
    if (
      secondaryMinDate &&
      isValidCalendarDate(secondaryMinDate) &&
      trimmed < secondaryMinDate
    ) {
      return secondaryMinDateErrorMessage || minDateErrorMessage;
    }
    if (validMax && trimmed > validMax) {
      return maxDateErrorMessage;
    }
    return null;
  }, [
    value,
    touched,
    minDate,
    secondaryMinDate,
    validMax,
    minDateErrorMessage,
    secondaryMinDateErrorMessage,
    maxDateErrorMessage,
  ]);

  const displayedError = inlineValidationError || externalError || null;

  const yearOptions = useMemo(() => {
    const todayYear = Number(todayIst.slice(0, 4));
    const minY = minDate && isValidCalendarDate(minDate) ? Number(minDate.slice(0, 4)) : 1920;
    const maxY = validMax ? Number(validMax.slice(0, 4)) : todayYear + 5;
    const startYear = Math.min(minY, viewYear);
    const endYear = Math.max(maxY, viewYear);
    const list: number[] = [];
    for (let y = endYear; y >= startYear; y--) {
      list.push(y);
    }
    return list;
  }, [todayIst, minDate, validMax, viewYear]);

  const isDateDisabled = (dateStr: string): boolean => {
    if (effectiveMin && dateStr < effectiveMin) return true;
    if (validMax && dateStr > validMax) return true;
    return false;
  };

  const canGoPrevMonth = useMemo(() => {
    if (!effectiveMin) return true;
    const prevMonthLastYear = viewMonth === 1 ? viewYear - 1 : viewYear;
    const prevMonthLastMonth = viewMonth === 1 ? 12 : viewMonth - 1;
    const prevMonthLastDay = toYyyyMmDd(
      prevMonthLastYear,
      prevMonthLastMonth,
      getDaysInMonth(prevMonthLastYear, prevMonthLastMonth)
    );
    return prevMonthLastDay >= effectiveMin;
  }, [effectiveMin, viewYear, viewMonth]);

  const canGoNextMonth = useMemo(() => {
    if (!validMax) return true;
    const nextMonthYear = viewMonth === 12 ? viewYear + 1 : viewYear;
    const nextMonth = viewMonth === 12 ? 1 : viewMonth + 1;
    const nextMonthFirstDay = toYyyyMmDd(nextMonthYear, nextMonth, 1);
    return nextMonthFirstDay <= validMax;
  }, [validMax, viewYear, viewMonth]);

  const handlePrevMonth = () => {
    if (!canGoPrevMonth) return;
    if (viewMonth === 1) {
      setViewYear((y) => y - 1);
      setViewMonth(12);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (!canGoNextMonth) return;
    if (viewMonth === 12) {
      setViewYear((y) => y + 1);
      setViewMonth(1);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const handleSelectDay = (dateStr: string) => {
    if (disabled || isDateDisabled(dateStr)) return;
    setTouched(true);
    onChange(dateStr);
    setIsOpen(false);
  };

  const handleSelectToday = () => {
    if (disabled || isDateDisabled(todayIst)) return;
    const parsed = parseMonthYear(todayIst, todayIst);
    setViewYear(parsed.year);
    setViewMonth(parsed.month);
    setTouched(true);
    onChange(todayIst);
    setIsOpen(false);
  };

  const handleToggleCalendar = () => {
    if (disabled) return;
    if (!isOpen) {
      const target = parseMonthYear(value, todayIst);
      setViewYear(target.year);
      setViewMonth(target.month);
    }
    setIsOpen((prev) => !prev);
  };

  const daysInMonth = getDaysInMonth(viewYear, viewMonth);
  const firstWeekday = getFirstWeekdayOfMonth(viewYear, viewMonth);
  const calendarCells: Array<{ day: number; dateStr: string } | null> = [];
  for (let i = 0; i < firstWeekday; i++) {
    calendarCells.push(null);
  }
  for (let d = 1; d <= daysInMonth; d++) {
    calendarCells.push({ day: d, dateStr: toYyyyMmDd(viewYear, viewMonth, d) });
  }

  const todayDisabled = isDateDisabled(todayIst);
  const readableSelected =
    value && isValidCalendarDate(value) && !inlineValidationError
      ? formatReadableDate(value, lang)
      : '';

  return (
    <div ref={containerRef} className={`relative space-y-1.5 ${className}`}>
      {label && (
        <div className="flex items-center justify-between gap-2">
          <label htmlFor={inputId} className="block text-xs font-semibold text-[#263238]">
            {label}
          </label>
          {readableSelected && (
            <span className="text-[11px] font-medium text-[#075B45] truncate">
              {readableSelected}
            </span>
          )}
        </div>
      )}

      <div className="relative flex items-center">
        <input
          id={inputId}
          data-testid={inputTestId}
          type="text"
          inputMode="numeric"
          maxLength={10}
          required={required}
          disabled={disabled}
          value={value}
          placeholder={placeholder}
          aria-invalid={Boolean(displayedError)}
          onChange={(e) => {
            setTouched(false);
            onChange(e.target.value);
          }}
          onBlur={() => setTouched(true)}
          className={`w-full h-11 pl-3.5 ${
            allowClear && value ? 'pr-20' : 'pr-11'
          } rounded-xl border bg-[#FAF7F0] text-sm text-[#263238] tabular-nums focus:outline-none transition-colors ${
            displayedError
              ? 'border-red-500 focus:border-red-600 focus:ring-2 focus:ring-red-200'
              : 'border-[#BD984B]/45 focus:border-[#075B45] focus:ring-2 focus:ring-[#075B45]/15'
          } ${disabled ? 'opacity-60 cursor-not-allowed' : ''} ${inputClassName}`}
        />

        <div className="absolute right-1.5 flex items-center gap-1">
          {allowClear && value && !disabled && (
            <button
              type="button"
              onClick={() => {
                setTouched(false);
                onChange('');
              }}
              aria-label="Clear date"
              title="Clear date"
              className="w-7 h-7 rounded-lg flex items-center justify-center text-[#4E5B61] hover:text-red-700 hover:bg-red-50 cursor-pointer transition-colors"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            type="button"
            disabled={disabled}
            onClick={handleToggleCalendar}
            aria-label={`Open calendar${label ? ` for ${label}` : ''}`}
            aria-expanded={isOpen}
            className="w-8 h-8 rounded-lg flex items-center justify-center text-[#075B45] hover:bg-[#075B45]/10 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            <CalendarIcon className="w-4 h-4 text-[#075B45]" />
          </button>
        </div>
      </div>

      {helperText && !displayedError && (
        <p className="text-[11px] text-[#4E5B61]">{helperText}</p>
      )}

      {displayedError && (
        <p role="alert" className="text-xs font-medium text-red-700 leading-snug">
          {displayedError}
        </p>
      )}

      {isOpen && (
        <div
          role="dialog"
          aria-label={`Calendar picker${label ? ` for ${label}` : ''}`}
          className="absolute left-0 right-auto z-50 mt-1.5 w-[min(316px,calc(100vw-2.5rem))] rounded-2xl border border-[#BD984B]/60 bg-[#FFFDF8] shadow-xl p-3.5 space-y-3"
        >
          {/* Header: Month/Year dropdowns & navigation */}
          <div className="flex items-center justify-between gap-1.5">
            <button
              type="button"
              disabled={!canGoPrevMonth}
              onClick={handlePrevMonth}
              aria-label="Previous month"
              className="w-8 h-8 rounded-lg border border-[#BD984B]/35 bg-[#FAF7F0] flex items-center justify-center text-[#075B45] hover:bg-[#075B45]/10 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors shrink-0"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>

            <div className="flex items-center gap-1.5 flex-1 justify-center">
              <select
                aria-label="Select month"
                value={viewMonth}
                onChange={(e) => setViewMonth(Number(e.target.value))}
                className="h-8 px-2 rounded-lg border border-[#BD984B]/35 bg-[#FAF7F0] text-xs font-semibold text-[#075B45] focus:outline-none focus:border-[#075B45] cursor-pointer"
              >
                {MONTH_NAMES.map((name, idx) => (
                  <option key={name} value={idx + 1}>
                    {name}
                  </option>
                ))}
              </select>

              <select
                aria-label="Select year"
                value={viewYear}
                onChange={(e) => setViewYear(Number(e.target.value))}
                className="h-8 px-2 rounded-lg border border-[#BD984B]/35 bg-[#FAF7F0] text-xs font-semibold text-[#075B45] tabular-nums focus:outline-none focus:border-[#075B45] cursor-pointer"
              >
                {yearOptions.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              disabled={!canGoNextMonth}
              onClick={handleNextMonth}
              aria-label="Next month"
              className="w-8 h-8 rounded-lg border border-[#BD984B]/35 bg-[#FAF7F0] flex items-center justify-center text-[#075B45] hover:bg-[#075B45]/10 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors shrink-0"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          {/* Weekday Headers */}
          <div className="grid grid-cols-7 gap-1 text-center">
            {WEEKDAY_HEADERS.map((wd) => (
              <div
                key={wd}
                className="text-[11px] font-semibold uppercase tracking-wide text-[#755718] py-1"
              >
                {wd}
              </div>
            ))}
          </div>

          {/* Day Grid */}
          <div className="grid grid-cols-7 gap-1">
            {calendarCells.map((cell, idx) => {
              if (!cell) {
                return <div key={`empty-${idx}`} className="h-9" aria-hidden="true" />;
              }

              const cellDisabled = isDateDisabled(cell.dateStr);
              const isSelected = value === cell.dateStr;
              const isToday = cell.dateStr === todayIst;

              let cellStyle =
                'bg-[#FFFDF8] text-[#263238] hover:bg-[#075B45]/12 hover:text-[#075B45] cursor-pointer font-medium';

              if (cellDisabled) {
                cellStyle =
                  'bg-[#F1EFEA] text-[#9EA6AB] opacity-60 cursor-not-allowed font-normal';
              } else if (isSelected && isToday) {
                cellStyle =
                  'bg-[#075B45] text-[#FAF7F0] ring-2 ring-[#BD984B] font-bold shadow-xs cursor-pointer';
              } else if (isSelected) {
                cellStyle = 'bg-[#075B45] text-[#FAF7F0] font-bold shadow-xs cursor-pointer';
              } else if (isToday) {
                cellStyle =
                  'bg-[#075B45]/12 text-[#075B45] ring-2 ring-[#BD984B] font-bold cursor-pointer hover:bg-[#075B45]/20';
              }

              return (
                <button
                  key={cell.dateStr}
                  type="button"
                  disabled={cellDisabled}
                  aria-disabled={cellDisabled}
                  aria-pressed={isSelected}
                  aria-current={isToday ? 'date' : undefined}
                  data-date={cell.dateStr}
                  title={
                    cellDisabled
                      ? `${cell.dateStr} (Unavailable)`
                      : isToday
                      ? `${cell.dateStr} (Today)`
                      : cell.dateStr
                  }
                  onClick={() => handleSelectDay(cell.dateStr)}
                  className={`relative h-9 rounded-lg text-xs tabular-nums flex flex-col items-center justify-center transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#075B45] ${cellStyle}`}
                >
                  <span>{cell.day}</span>
                  {isToday && (
                    <span
                      aria-hidden="true"
                      className={`w-1 h-1 rounded-full mt-0.5 ${
                        isSelected ? 'bg-[#BD984B]' : 'bg-[#075B45]'
                      }`}
                    />
                  )}
                </button>
              );
            })}
          </div>

          {/* Footer: Today shortcut & clear/close */}
          <div className="pt-2 border-t border-[#BD984B]/25 flex items-center justify-between gap-2 text-xs">
            <button
              type="button"
              disabled={todayDisabled}
              onClick={handleSelectToday}
              className="px-2.5 py-1.5 rounded-lg bg-[#075B45]/10 text-[#075B45] font-semibold hover:bg-[#075B45]/20 disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer transition-colors"
            >
              Today ({todayIst})
            </button>

            <div className="flex items-center gap-1.5">
              {allowClear && value && (
                <button
                  type="button"
                  onClick={() => {
                    setTouched(false);
                    onChange('');
                    setIsOpen(false);
                  }}
                  className="px-2 py-1.5 rounded-lg text-[#4E5B61] hover:text-red-700 hover:bg-red-50 font-medium cursor-pointer transition-colors"
                >
                  Clear
                </button>
              )}
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="px-2.5 py-1.5 rounded-lg bg-[#FAF7F0] border border-[#BD984B]/40 text-[#263238] font-medium hover:border-[#075B45] cursor-pointer transition-colors"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
