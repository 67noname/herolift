'use client';

import { useRef, useState, type ComponentProps } from 'react';
import { ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react';
import { Popover } from '@base-ui/react/popover';
import { useLanguage } from '@/components/language-provider';

interface DateInputProps extends Pick<ComponentProps<'input'>, 'className' | 'aria-invalid' | 'aria-describedby'> {
  value: string;
  onValueChange: (iso: string) => void;
}

function isoDate(year: number, month: number, day: number) {
  return [String(year).padStart(4, '0'), String(month).padStart(2, '0'), String(day).padStart(2, '0')].join('-');
}

function displayDate(iso: string, english: boolean) {
  if (!iso) return '';
  const [year, month, day] = iso.split('-');
  return english ? `${month}/${day}/${year}` : `${day}.${month}.${year}`;
}

function parseDate(text: string, english: boolean) {
  const parts = text.match(english ? /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/ : /^(\d{1,2})\.(\d{1,2})\.(\d{4})$/)
    ?? text.match(/^(\d{2})(\d{2})(\d{4})$/);
  if (!parts || Number(parts[3]) === 0) return '';
  const iso = isoDate(+parts[3], +parts[english ? 1 : 2], +parts[english ? 2 : 1]);
  const date = new Date(iso + 'T00:00:00Z');
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === iso ? iso : '';
}

export function DateInput({ value, onValueChange, ...props }: DateInputProps) {
  const { language } = useLanguage();
  const english = language === 'en';
  const locale = english ? 'en-US' : 'ru-RU';
  const hint = english ? 'mm/dd/yyyy' : 'дд.мм.гггг';
  const [draft, setDraft] = useState<{ text: string; iso: string; locale: string } | null>(null);
  const text = draft?.iso === value && draft.locale === locale ? draft.text : displayDate(value, english);
  const [open, setOpen] = useState(false);
  const [month, setMonth] = useState('2000-01');
  const anchor = useRef<HTMLSpanElement>(null);
  const first = new Date(month + '-01T00:00:00Z');
  const last = new Date(first);
  last.setUTCMonth(last.getUTCMonth() + 1, 0);
  const offset = (first.getUTCDay() + (english ? 0 : 6)) % 7;
  const title = first.toLocaleDateString(locale, { month: 'long', year: 'numeric', timeZone: 'UTC' });
  const calendarLabel = english ? 'Choose date' : 'Выбрать дату';

  function toggle(next: boolean) {
    if (next) {
      const today = new Date();
      setMonth((value || isoDate(today.getFullYear(), today.getMonth() + 1, today.getDate())).slice(0, 7));
    }
    setOpen(next);
  }
  function moveMonth(delta: number) {
    const next = new Date(first);
    next.setUTCMonth(next.getUTCMonth() + delta);
    setMonth(next.toISOString().slice(0, 7));
  }
  function select(iso: string) {
    setDraft(null);
    onValueChange(iso);
    setOpen(false);
  }
  return (
    <Popover.Root open={open} onOpenChange={toggle} modal={false}>
      <span ref={anchor} className="date-control" lang={locale}>
        <input {...props} type="text" inputMode="numeric" autoComplete="off" placeholder={hint}
          value={text} aria-invalid={props['aria-invalid'] || (!!text && !value)}
          onClick={() => toggle(true)}
          onKeyDown={event => { if (event.altKey && event.key === 'ArrowDown') { event.preventDefault(); toggle(true); } }}
          onBlur={() => { if (value) setDraft(null); }}
          onChange={event => {
            const typed = event.target.value;
            const iso = parseDate(typed, english);
            setDraft({ text: typed, iso, locale });
            onValueChange(iso);
            if (iso) setMonth(iso.slice(0, 7));
          }} />
        <Popover.Trigger type="button" aria-label={calendarLabel} className="date-toggle">
          <ChevronDown size={16} aria-hidden="true" />
        </Popover.Trigger>
      </span>
      <Popover.Portal>
        <Popover.Positioner anchor={anchor} sideOffset={4} collisionPadding={8} className="z-[100]">
          <Popover.Popup initialFocus={false} lang={locale} aria-label={calendarLabel}
            className="w-64 max-w-[calc(100vw-1rem)] rounded-2xl border border-border bg-card p-3 text-sm text-foreground shadow-lg">
            <div className="flex items-center justify-between">
              <button type="button" disabled={month === '0001-01'} aria-label={english ? 'Previous month' : 'Предыдущий месяц'} onClick={() => moveMonth(-1)} className="p-2"><ChevronLeft size={16}/></button>
              <strong aria-live="polite">{title}</strong>
              <button type="button" disabled={month === '9999-12'} aria-label={english ? 'Next month' : 'Следующий месяц'} onClick={() => moveMonth(1)} className="p-2"><ChevronRight size={16}/></button>
            </div>
            <div className="grid grid-cols-7 text-center">
              {(english ? ['Su','Mo','Tu','We','Th','Fr','Sa'] : ['Пн','Вт','Ср','Чт','Пт','Сб','Вс']).map(day =>
                <span key={day} className="py-1 text-xs text-muted-foreground">{day}</span>)}
              {Array.from({ length: last.getUTCDate() }, (_, index) => {
                const iso = month + '-' + String(index + 1).padStart(2, '0');
                return <button type="button" key={iso} aria-label={displayDate(iso, english)} aria-pressed={iso === value}
                  style={index === 0 ? { gridColumnStart: offset + 1 } : undefined}
                  className="rounded-lg py-1.5 hover:bg-secondary aria-pressed:bg-primary aria-pressed:text-primary-foreground"
                  onClick={() => select(iso)}>{index + 1}</button>;
              })}
            </div>
            <button type="button" className="mt-1 ms-2 mb-2 px-2 py-1 text-primary" onClick={() => setOpen(false)}>{english ? 'Cancel' : 'Отменить'}</button>
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}
