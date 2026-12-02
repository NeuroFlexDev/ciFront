import { fireEvent, render, screen, cleanup } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import DateTimeField from './DateTimeField';

afterEach(cleanup);
it('commits a selected local date and time only after confirmation', () => {
  const change = vi.fn();
  render(<DateTimeField label='Срок прохождения' value='2026-12-02T18:45' onChange={change} />);
  fireEvent.click(screen.getByRole('button', { name: /Срок прохождения/ }));
  fireEvent.click(screen.getByRole('button', { name: '5 декабря 2026 г.' }));
  expect(change).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Готово' }));
  expect(change).toHaveBeenCalledExactlyOnceWith('2026-12-05T18:45');
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
});
it('cancels without losing the original deadline and supports double click across years', () => {
  const change = vi.fn();
  render(<DateTimeField label='Срок' value='2026-12-31T09:30' onChange={change} />);
  fireEvent.click(screen.getByRole('button', { name: /Срок/ }));
  fireEvent.click(screen.getByRole('button', { name: 'Следующий месяц' }));
  fireEvent.click(screen.getByRole('button', { name: '3 января 2027 г.' }));
  fireEvent.click(screen.getByRole('button', { name: 'Отмена' }));
  expect(change).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: /Срок/ }));
  fireEvent.click(screen.getByRole('button', { name: 'Следующий месяц' }));
  fireEvent.doubleClick(screen.getByRole('button', { name: '3 января 2027 г.' }));
  expect(change).toHaveBeenCalledExactlyOnceWith('2027-01-03T09:30');
});
