import { useState } from 'react';
import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react';
import AdminDialog from './Admin/AdminDialog';
import { useLocale } from '@/i18n/useLocale';
import s from './dateTimeField.module.css';

const pad = (value: number) => String(value).padStart(2, '0');
const datePart = (date: Date) =>
  `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

export default function DateTimeField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  const { t, locale } = useLocale();
  const [open, setOpen] = useState(false);
  const [day, setDay] = useState('');
  const [time, setTime] = useState('');
  const [month, setMonth] = useState(new Date());
  const displayLocale = locale === 'ru' ? 'ru-RU' : 'en-GB';
  function show() {
    const initial = value ? new Date(value) : new Date();
    const date = Number.isNaN(initial.getTime()) ? new Date() : initial;
    setDay(datePart(date));
    setTime(value ? `${pad(date.getHours())}:${pad(date.getMinutes())}` : '18:00');
    setMonth(new Date(date.getFullYear(), date.getMonth(), 1));
    setOpen(true);
  }
  function commit(selectedDay = day) {
    if (!selectedDay || !time) return;
    onChange(`${selectedDay}T${time}`);
    setOpen(false);
  }
  const days = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const offset = (month.getDay() + 6) % 7;
  return (
    <div className={s.field}>
      <span>{label}</span>
      <button
        type='button'
        className={s.trigger}
        aria-label={`${label}: ${value ? new Date(value).toLocaleString(displayLocale) : t('Без срока')}`}
        onClick={show}
      >
        <span>
          {value
            ? new Date(value).toLocaleString(displayLocale, {
                dateStyle: 'long',
                timeStyle: 'short',
              })
            : t('Без срока')}
        </span>
        <CalendarDays size={20} aria-hidden />
      </button>
      {open && (
        <AdminDialog title={label} onClose={() => setOpen(false)} className={s.dialog}>
          <div className={s.month}>
            <button
              type='button'
              aria-label={t('Предыдущий месяц')}
              onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))}
            >
              <ChevronLeft size={20} />
            </button>
            <strong aria-live='polite'>
              {month.toLocaleDateString(displayLocale, { month: 'long', year: 'numeric' })}
            </strong>
            <button
              type='button'
              aria-label={t('Следующий месяц')}
              onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))}
            >
              <ChevronRight size={20} />
            </button>
          </div>
          <div className={s.calendar}>
            {Array.from({ length: 7 }, (_, index) => (
              <span className={s.weekday} key={`w${index}`}>
                {new Date(2026, 10, 2 + index).toLocaleDateString(displayLocale, {
                  weekday: 'short',
                })}
              </span>
            ))}
            {Array.from({ length: offset }, (_, i) => (
              <span key={`s${i}`} />
            ))}
            {Array.from({ length: days }, (_, i) => {
              const date = new Date(month.getFullYear(), month.getMonth(), i + 1),
                key = datePart(date);
              return (
                <button
                  type='button'
                  key={key}
                  aria-label={date.toLocaleDateString(displayLocale, {
                    day: 'numeric',
                    month: 'long',
                    year: 'numeric',
                  })}
                  aria-pressed={day === key}
                  className={day === key ? s.selected : ''}
                  onClick={() => setDay(key)}
                  onDoubleClick={() => commit(key)}
                >
                  {i + 1}
                </button>
              );
            })}
          </div>
          <label className={s.time}>
            {t('Время')}
            <input type='time' value={time} required onChange={(e) => setTime(e.target.value)} />
          </label>
          <p className={s.hint}>
            {t(
              'Выберите дату и время, затем нажмите «Готово». Время указано для вашего часового пояса.',
            )}
          </p>
          <div className={s.actions}>
            <button
              type='button'
              onClick={() => {
                onChange('');
                setOpen(false);
              }}
            >
              {t('Без срока')}
            </button>
            <button type='button' onClick={() => setOpen(false)}>
              {t('Отмена')}
            </button>
            <button
              type='button'
              className={s.done}
              disabled={!day || !time}
              onClick={() => commit()}
            >
              {t('Готово')}
            </button>
          </div>
        </AdminDialog>
      )}
    </div>
  );
}
