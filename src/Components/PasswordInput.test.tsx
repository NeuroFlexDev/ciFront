import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import PasswordInput from './PasswordInput';

it('reveals the typed value without submitting or modifying it', () => {
  const submit = vi.fn((e) => e.preventDefault());
  render(
    <form onSubmit={submit}>
      <label>
        Новый пароль
        <PasswordInput defaultValue='Test-Password-12' />
      </label>
    </form>,
  );
  const input = screen.getByLabelText('Новый пароль');
  fireEvent.click(screen.getByRole('button', { name: 'Показать пароль' }));
  expect(input).toHaveAttribute('type', 'text');
  expect(input).toHaveValue('Test-Password-12');
  fireEvent.click(screen.getByRole('button', { name: 'Скрыть пароль' }));
  expect(input).toHaveAttribute('type', 'password');
  expect(submit).not.toHaveBeenCalled();
});
