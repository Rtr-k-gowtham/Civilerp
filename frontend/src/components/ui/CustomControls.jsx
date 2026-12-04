import React, { useState, useRef, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown, Check, Search, X, Calendar as CalendarIcon, ChevronLeft, ChevronRight } from 'lucide-react';

function getNodeText(node) {
  if (node === null || node === undefined || typeof node === 'boolean') return '';
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(getNodeText).join('');
  if (React.isValidElement(node)) return getNodeText(node.props?.children);
  return '';
}

function extractOptions(children, groupName = null) {
  const result = [];
  React.Children.forEach(children, (child) => {
    if (!child) return;
    if (Array.isArray(child)) {
      result.push(...extractOptions(child, groupName));
      return;
    }
    if (!React.isValidElement(child)) return;

    if (child.type === React.Fragment) {
      result.push(...extractOptions(child.props.children, groupName));
    } else if (child.type === 'optgroup') {
      result.push(...extractOptions(child.props.children, child.props.label || null));
    } else if (child.type === 'option') {
      const label = getNodeText(child.props.children);
      const value = child.props.value !== undefined ? String(child.props.value) : label;
      result.push({
        value,
        label,
        disabled: Boolean(child.props.disabled),
        group: groupName,
      });
    }
  });
  return result;
}

function useIsMobile() {
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < 640 : false
  );
  useEffect(() => {
    const mq = window.matchMedia('(max-width: 639px)');
    const update = () => setIsMobile(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, []);
  return isMobile;
}

function computePopoverStyle(triggerEl, preferredWidth = null, estHeight = 300) {
  if (!triggerEl) return {};
  const rect = triggerEl.getBoundingClientRect();
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const width = preferredWidth ? Math.max(rect.width, preferredWidth) : rect.width;
  const clampedWidth = Math.min(width, vw - 16);
  let left = rect.left;
  if (left + clampedWidth > vw - 8) {
    left = Math.max(8, vw - clampedWidth - 8);
  }
  const spaceBelow = vh - rect.bottom - 8;
  const spaceAbove = rect.top - 8;
  const openUp = spaceBelow < estHeight && spaceAbove > spaceBelow;
  return {
    position: 'fixed',
    left: `${left}px`,
    width: `${clampedWidth}px`,
    ...(openUp
      ? { bottom: `${vh - rect.top + 6}px` }
      : { top: `${rect.bottom + 6}px` }),
    zIndex: 120,
  };
}

export function CustomSelect({
  className = '',
  children,
  value,
  defaultValue,
  onChange,
  disabled = false,
  required = false,
  name,
  placeholder = 'Select...',
  title,
  'aria-label': ariaLabel,
}) {
  const isMobile = useIsMobile();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [popoverStyle, setPopoverStyle] = useState({});
  const triggerRef = useRef(null);
  const menuRef = useRef(null);
  const searchRef = useRef(null);

  const options = useMemo(() => extractOptions(children), [children]);
  const currentValue = value !== undefined ? String(value ?? '') : defaultValue !== undefined ? String(defaultValue ?? '') : (options[0]?.value ?? '');
  const selectedOption = options.find((o) => o.value === currentValue) || options[0];

  const filteredOptions = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter((o) => o.label.toLowerCase().includes(q));
  }, [options, query]);

  const showSearch = options.length > 6;

  useEffect(() => {
    if (!open) {
      setQuery('');
      return;
    }
    if (!isMobile && triggerRef.current) {
      setPopoverStyle(computePopoverStyle(triggerRef.current, 220, 280));
    }
    if (showSearch) {
      setTimeout(() => searchRef.current?.focus(), 30);
    }

    const handleKey = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };
    const handleClickOutside = (e) => {
      if (
        triggerRef.current?.contains(e.target) ||
        menuRef.current?.contains(e.target)
      ) {
        return;
      }
      setOpen(false);
    };
    const handleScrollOrResize = (e) => {
      if (menuRef.current?.contains(e.target)) return;
      if (!isMobile && triggerRef.current) {
        setPopoverStyle(computePopoverStyle(triggerRef.current, 220, 280));
      }
    };

    document.addEventListener('keydown', handleKey);
    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('resize', handleScrollOrResize);
    window.addEventListener('scroll', handleScrollOrResize, true);
    return () => {
      document.removeEventListener('keydown', handleKey);
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('resize', handleScrollOrResize);
      window.removeEventListener('scroll', handleScrollOrResize, true);
    };
  }, [open, isMobile, showSearch]);

  const handleSelect = (opt) => {
    if (opt.disabled) return;
    setOpen(false);
    if (onChange) {
      onChange({
        target: { value: opt.value, name },
        currentTarget: { value: opt.value, name },
      });
    }
  };

  const renderOptionsList = () => (
    <div className="overflow-y-auto overscroll-contain max-h-[52vh] sm:max-h-60 p-1.5 space-y-0.5">
      {filteredOptions.length === 0 ? (
        <div className="py-6 text-center text-xs text-slate-400">No matching options</div>
      ) : (
        filteredOptions.map((opt, idx) => {
          const isSelected = opt.value === currentValue;
          return (
            <button
              key={`${opt.value}-${idx}`}
              type="button"
              disabled={opt.disabled}
              onClick={() => handleSelect(opt)}
              className={`w-full flex items-center justify-between gap-2 rounded-lg px-3 py-2.5 sm:py-2 text-left text-sm sm:text-xs transition-colors ${
                opt.disabled
                  ? 'opacity-40 cursor-not-allowed text-slate-400'
                  : isSelected
                    ? 'bg-blue-50 text-blue-700 font-semibold'
                    : 'text-slate-700 hover:bg-slate-50 active:bg-slate-100'
              }`}
            >
              <span className="truncate">{opt.label}</span>
              {isSelected && <Check className="h-4 w-4 sm:h-3.5 sm:w-3.5 shrink-0 text-blue-600" />}
            </button>
          );
        })
      )}
    </div>
  );

  return (
    <div className="relative w-full">
      {required && (
        <input
          type="text"
          tabIndex={-1}
          aria-hidden="true"
          required
          value={currentValue}
          onChange={() => {}}
          className="sr-only pointer-events-none"
        />
      )}
      <button
        ref={triggerRef}
        type="button"
        disabled={disabled}
        aria-label={ariaLabel}
        title={title}
        onClick={() => !disabled && setOpen((v) => !v)}
        className={`h-10 w-full flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3 text-left text-sm text-slate-900 shadow-2xs transition-colors hover:border-slate-300 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/15 disabled:bg-slate-50 disabled:text-slate-400 ${className}`}
      >
        <span className={`truncate ${!selectedOption?.label ? 'text-slate-400' : ''}`}>
          {selectedOption ? selectedOption.label : placeholder}
        </span>
        <ChevronDown
          className={`h-4 w-4 shrink-0 text-slate-400 transition-transform duration-150 ${open ? 'rotate-180 text-blue-500' : ''}`}
        />
      </button>

      {open &&
        createPortal(
          isMobile ? (
            <div
              className="fixed inset-0 z-[120] flex items-end bg-slate-900/45 backdrop-blur-[1px]"
              onClick={() => setOpen(false)}
            >
              <div
                ref={menuRef}
                onClick={(e) => e.stopPropagation()}
                className="w-full rounded-t-2xl border-t border-slate-200 bg-white shadow-2xl pb-safe animate-in slide-in-from-bottom duration-150"
              >
                <div className="mx-auto mt-2.5 mb-1 h-1 w-10 rounded-full bg-slate-300" />
                <div className="flex items-center justify-between border-b border-slate-100 px-4 py-2.5">
                  <span className="text-sm font-semibold text-slate-900">
                    {ariaLabel || title || 'Select Option'}
                  </span>
                  <button
                    type="button"
                    onClick={() => setOpen(false)}
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
                {showSearch && (
                  <div className="border-b border-slate-100 px-3 py-2">
                    <div className="relative">
                      <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                      <input
                        ref={searchRef}
                        type="text"
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                        placeholder="Search..."
                        className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50 pl-8 pr-3 text-sm text-slate-800 placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none"
                      />
                    </div>
                  </div>
                )}
                {renderOptionsList()}
              </div>
            </div>
          ) : (
            <div
              ref={menuRef}
              style={popoverStyle}
              className="rounded-xl border border-slate-200 bg-white shadow-xl ring-1 ring-slate-900/5 overflow-hidden"
            >
              {showSearch && (
                <div className="border-b border-slate-100 p-2">
                  <div className="relative">
                    <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                    <input
                      ref={searchRef}
                      type="text"
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                      placeholder="Search..."
                      className="h-8 w-full rounded-lg border border-slate-200 bg-slate-50 pl-8 pr-2.5 text-xs text-slate-800 placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none"
                    />
                  </div>
                </div>
              )}
              {renderOptionsList()}
            </div>
          ),
          document.body
        )}
    </div>
  );
}

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];
const SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

function parseIsoDate(str) {
  if (!str || !/^\d{4}-\d{2}-\d{2}$/.test(str)) return null;
  const [y, m, d] = str.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  if (dt.getFullYear() !== y || dt.getMonth() !== m - 1 || dt.getDate() !== d) return null;
  return dt;
}

function toIsoDate(dt) {
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, '0');
  const d = String(dt.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function formatDisplayDate(str) {
  const dt = parseIsoDate(str);
  if (!dt) return '';
  return `${String(dt.getDate()).padStart(2, '0')} ${SHORT_MONTHS[dt.getMonth()]} ${dt.getFullYear()}`;
}

export function CustomDatePicker({
  value = '',
  onChange,
  min,
  max,
  disabled = false,
  required = false,
  name,
  placeholder = 'Select date',
  className = '',
  'aria-label': ariaLabel,
}) {
  const isMobile = useIsMobile();
  const [open, setOpen] = useState(false);
  const [popoverStyle, setPopoverStyle] = useState({});
  const triggerRef = useRef(null);
  const panelRef = useRef(null);

  const selectedDate = parseIsoDate(value);
  const todayIso = toIsoDate(new Date());

  const [viewYear, setViewYear] = useState(() => (selectedDate || new Date()).getFullYear());
  const [viewMonth, setViewMonth] = useState(() => (selectedDate || new Date()).getMonth());

  useEffect(() => {
    if (open) {
      const base = parseIsoDate(value) || new Date();
      setViewYear(base.getFullYear());
      setViewMonth(base.getMonth());
      if (!isMobile && triggerRef.current) {
        setPopoverStyle(computePopoverStyle(triggerRef.current, 290, 340));
      }
    }
  }, [open, value, isMobile]);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };
    const handleClickOutside = (e) => {
      if (triggerRef.current?.contains(e.target) || panelRef.current?.contains(e.target)) return;
      setOpen(false);
    };
    const handleScrollOrResize = (e) => {
      if (panelRef.current?.contains(e.target)) return;
      if (!isMobile && triggerRef.current) {
        setPopoverStyle(computePopoverStyle(triggerRef.current, 290, 340));
      }
    };
    document.addEventListener('keydown', handleKey);
    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('resize', handleScrollOrResize);
    window.addEventListener('scroll', handleScrollOrResize, true);
    return () => {
      document.removeEventListener('keydown', handleKey);
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('resize', handleScrollOrResize);
      window.removeEventListener('scroll', handleScrollOrResize, true);
    };
  }, [open, isMobile]);

  const emitDate = (iso) => {
    setOpen(false);
    if (onChange) {
      onChange({
        target: { value: iso, name },
        currentTarget: { value: iso, name },
      });
    }
  };

  const prevMonth = () => {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const nextMonth = () => {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const calendarDays = useMemo(() => {
    const firstDayOfMonth = new Date(viewYear, viewMonth, 1).getDay();
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const prevMonthDays = new Date(viewYear, viewMonth, 0).getDate();
    const cells = [];

    for (let i = firstDayOfMonth - 1; i >= 0; i--) {
      const d = new Date(viewYear, viewMonth - 1, prevMonthDays - i);
      cells.push({ date: d, iso: toIsoDate(d), inMonth: false });
    }
    for (let dNum = 1; dNum <= daysInMonth; dNum++) {
      const d = new Date(viewYear, viewMonth, dNum);
      cells.push({ date: d, iso: toIsoDate(d), inMonth: true });
    }
    const remaining = 42 - cells.length;
    for (let i = 1; i <= remaining; i++) {
      const d = new Date(viewYear, viewMonth + 1, i);
      cells.push({ date: d, iso: toIsoDate(d), inMonth: false });
    }
    return cells;
  }, [viewYear, viewMonth]);

  const isDisabledDay = (iso) => {
    if (min && iso < min) return true;
    if (max && iso > max) return true;
    return false;
  };

  const renderCalendarBody = () => (
    <div className="p-3 sm:p-3.5 select-none">
      {/* Month / Year Navigation */}
      <div className="flex items-center justify-between mb-3">
        <button
          type="button"
          onClick={prevMonth}
          className="flex h-9 w-9 sm:h-7 sm:w-7 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 active:bg-slate-100"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
        <div className="text-sm font-semibold text-slate-900">
          {MONTH_NAMES[viewMonth]} {viewYear}
        </div>
        <button
          type="button"
          onClick={nextMonth}
          className="flex h-9 w-9 sm:h-7 sm:w-7 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 active:bg-slate-100"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>

      {/* Weekday headers */}
      <div className="grid grid-cols-7 gap-1 mb-1">
        {WEEKDAYS.map((wd) => (
          <div key={wd} className="text-center text-[11px] font-semibold text-slate-400 py-1">
            {wd}
          </div>
        ))}
      </div>

      {/* Day grid */}
      <div className="grid grid-cols-7 gap-1">
        {calendarDays.map(({ date, iso, inMonth }) => {
          const isSelected = iso === value;
          const isToday = iso === todayIso;
          const dayDisabled = isDisabledDay(iso);
          return (
            <button
              key={iso}
              type="button"
              disabled={dayDisabled}
              onClick={() => emitDate(iso)}
              className={`h-10 sm:h-8 w-full rounded-lg text-xs font-medium transition-colors flex items-center justify-center ${
                dayDisabled
                  ? 'opacity-30 cursor-not-allowed text-slate-300'
                  : isSelected
                    ? 'bg-blue-600 text-white font-semibold shadow-xs'
                    : isToday
                      ? 'ring-1 ring-blue-500 text-blue-600 font-semibold hover:bg-blue-50'
                      : inMonth
                        ? 'text-slate-700 hover:bg-slate-100 active:bg-slate-200'
                        : 'text-slate-300 hover:bg-slate-50'
              }`}
            >
              {date.getDate()}
            </button>
          );
        })}
      </div>

      {/* Footer */}
      <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2.5">
        <button
          type="button"
          onClick={() => emitDate('')}
          className="rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-500 hover:bg-slate-100 hover:text-slate-700"
        >
          Clear
        </button>
        <button
          type="button"
          onClick={() => emitDate(todayIso)}
          className="rounded-lg bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-100"
        >
          Today
        </button>
      </div>
    </div>
  );

  return (
    <div className="relative w-full">
      {required && (
        <input
          type="text"
          tabIndex={-1}
          aria-hidden="true"
          required
          value={value || ''}
          onChange={() => {}}
          className="sr-only pointer-events-none"
        />
      )}
      <button
        ref={triggerRef}
        type="button"
        disabled={disabled}
        aria-label={ariaLabel}
        onClick={() => !disabled && setOpen((v) => !v)}
        className={`h-10 w-full flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3 text-left text-sm text-slate-900 shadow-2xs transition-colors hover:border-slate-300 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/15 disabled:bg-slate-50 disabled:text-slate-400 ${className}`}
      >
        <span className={`truncate ${!value ? 'text-slate-400' : ''}`}>
          {value ? formatDisplayDate(value) : placeholder}
        </span>
        <CalendarIcon className={`h-4 w-4 shrink-0 ${open ? 'text-blue-500' : 'text-slate-400'}`} />
      </button>

      {open &&
        createPortal(
          isMobile ? (
            <div
              className="fixed inset-0 z-[120] flex items-end bg-slate-900/45 backdrop-blur-[1px]"
              onClick={() => setOpen(false)}
            >
              <div
                ref={panelRef}
                onClick={(e) => e.stopPropagation()}
                className="w-full rounded-t-2xl border-t border-slate-200 bg-white shadow-2xl pb-safe"
              >
                <div className="mx-auto mt-2.5 mb-1 h-1 w-10 rounded-full bg-slate-300" />
                <div className="flex items-center justify-between border-b border-slate-100 px-4 py-2.5">
                  <span className="text-sm font-semibold text-slate-900">
                    {ariaLabel || 'Select Date'}
                  </span>
                  <button
                    type="button"
                    onClick={() => setOpen(false)}
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
                {renderCalendarBody()}
              </div>
            </div>
          ) : (
            <div
              ref={panelRef}
              style={popoverStyle}
              className="rounded-xl border border-slate-200 bg-white shadow-xl ring-1 ring-slate-900/5 overflow-hidden"
            >
              {renderCalendarBody()}
            </div>
          ),
          document.body
        )}
    </div>
  );
}
