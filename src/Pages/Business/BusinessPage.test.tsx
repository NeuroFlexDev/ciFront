import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import type { ReactNode } from 'react';
import { api } from '@/shared/api';
import BusinessPage from './BusinessPage';
const state = vi.hoisted(() => ({ role: 'owner' }));
vi.mock('@/shared/api', () => ({
  api: { get: vi.fn(), post: vi.fn(), patch: vi.fn(), put: vi.fn(), delete: vi.fn() },
}));
vi.mock('@/auth/useAuth', () => ({
  useAuth: () => ({
    user: {
      id: 1,
      organization_id: 2,
      organization_kind: 'business',
      organization_role: state.role,
    },
  }),
}));
vi.mock('../Workspace/shared', () => ({
  Shell: ({ children, action }: { children: ReactNode; action: ReactNode }) => (
    <main>
      {action}
      {children}
    </main>
  ),
  CopyLink: ({ url }: { url: string }) => (
    <input aria-label='Invitation URL' value={url} readOnly />
  ),
  styles: {},
  statuses: { published: 'Опубликован' },
  errorText: (e: unknown) => (e instanceof Error ? e.message : 'Ошибка'),
}));
const position = {
  id: 10,
  name: 'Специалист поддержки',
  description: 'Работа с клиентами',
  responsibilities: 'Решать обращения',
  competencies: 'Проверять решения',
  revision: 3,
  is_archived: false,
  employee_count: 1,
  course_count: 1,
};
function open(path = '/company?tab=positions') {
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path='/company' element={<BusinessPage />} />
        <Route path='/company/positions/:positionId' element={<BusinessPage />} />
        <Route path='/express' element={<h1>Course wizard</h1>} />
      </Routes>
    </MemoryRouter>,
  );
}
beforeEach(() => {
  state.role = 'owner';
  vi.mocked(api.get).mockImplementation(
    async (path) =>
      ({
        data:
          path === '/business/dashboard'
            ? {
                scope: state.role === 'owner' ? 'company' : 'team',
                company_name: 'Company',
                employees: 1,
                candidates: 1,
                unassigned: 0,
                metrics: {
                  assigned: 2,
                  completed: 1,
                  in_progress: 1,
                  overdue: 0,
                  pending_reviews: 0,
                },
                managers:
                  state.role === 'owner'
                    ? [
                        {
                          id: 8,
                          full_name: 'Анна',
                          email: 'manager@example.test',
                          is_active: true,
                          employees: 1,
                          candidates: 1,
                          assigned: 2,
                          completed: 1,
                        },
                      ]
                    : [],
              }
            : path === '/business/positions/10'
              ? position
              : path.includes('/regulations')
                ? {
                    total: 1,
                    items: [
                      {
                        id: 50,
                        name: 'Поддержка клиентов',
                        status: 'ready',
                        publication_status: 'published',
                        content_revision: 4,
                      },
                    ],
                  }
                : path.includes('/positions')
                  ? { total: 1, items: [position] }
                  : path.includes('/employees')
                    ? {
                        total: 1,
                        items: [
                          {
                            id: 2,
                            email: 'employee@example.test',
                            full_name: 'Иван',
                            organization_role: path.includes('role=candidate')
                              ? 'candidate'
                              : 'member',
                            is_active: true,
                            auth_version: 4,
                            position_id: null,
                            manager_id: 8,
                          },
                        ],
                      }
                    : { items: [] },
      }) as never,
  );
});
afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});
it('offers assignment directly from the employee row and before editing in the card', async () => {
  state.role = 'manager';
  open('/company?tab=employees');
  const action = await screen.findByRole('button', { name: 'Настроить доступ: Иван' });
  const row = within(action.closest('tr')!);
  expect(row.getByRole('link', { name: 'Назначить обучение' })).toHaveAttribute(
    'href',
    '/assignments?user=2',
  );
  fireEvent.click(action);
  const card = within(screen.getByRole('dialog', { name: 'Иван' }));
  const assign = card.getByRole('link', { name: 'Назначить обучение' });
  expect(assign).toHaveAttribute('href', '/assignments?user=2');
  expect(
    assign.compareDocumentPosition(card.getByRole('button', { name: 'Удалить из команды' })) &
      Node.DOCUMENT_POSITION_FOLLOWING,
  ).toBeTruthy();
});

it.each([
  { is_active: false, organization_role: 'member' },
  { is_active: true, organization_role: 'manager' },
  { is_active: true, organization_role: 'member', organization_removed_at: '2026-11-01T00:00:00Z' },
])('does not offer assignments to unavailable or non-learner accounts: %j', async (member) => {
  const get = vi.mocked(api.get).getMockImplementation()!;
  vi.mocked(api.get).mockImplementation(async (path, ...args) => {
    if (path.includes('/employees'))
      return {
        data: { total: 1, items: [{ id: 2, full_name: 'Иван', auth_version: 4, ...member }] },
      } as never;
    return get(path, ...args);
  });
  open('/company?tab=employees');
  const action = await screen.findByRole('button', { name: 'Настроить доступ: Иван' });
  expect(
    within(action.closest('tr')!).queryByRole('link', { name: 'Назначить обучение' }),
  ).not.toBeInTheDocument();
  fireEvent.click(action);
  expect(
    within(screen.getByRole('dialog', { name: 'Иван' })).queryByRole('link', {
      name: 'Назначить обучение',
    }),
  ).not.toBeInTheDocument();
});
it('owner invites a manager with no employee position or password', async () => {
  vi.mocked(api.post).mockResolvedValue({
    data: { url: 'https://example.test/invite#token=opaque', mail_status: 'queued' },
  });
  open('/company?tab=employees');
  fireEvent.click(await screen.findByRole('button', { name: 'Добавить сотрудника' }));
  fireEvent.click(screen.getByRole('button', { name: 'Пригласить по почте' }));
  fireEvent.change(screen.getByLabelText('Электронная почта'), {
    target: { value: 'manager@example.test' },
  });
  fireEvent.change(screen.getByLabelText('Роль'), { target: { value: 'manager' } });
  expect(screen.queryByLabelText('Должность')).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Создать приглашение' }));
  await screen.findByLabelText('Invitation URL');
  expect(api.post).toHaveBeenCalledWith('/business/invitations', {
    email: 'manager@example.test',
    role: 'manager',
    position_id: null,
    manager_id: null,
    locale: 'ru',
  });
});

it('removes an employee only after a named confirmation and keeps failures visible', async () => {
  vi.mocked(api.delete).mockRejectedValueOnce(new Error('Участник уже изменён'));
  open('/company?tab=employees');
  fireEvent.click(await screen.findByRole('button', { name: 'Настроить доступ: Иван' }));
  fireEvent.click(screen.getByRole('button', { name: 'Удалить из команды' }));
  const dialog = screen.getByRole('dialog', { name: 'Удалить из команды: «Иван»?' });
  expect(within(dialog).getByText(/ответы и результаты обучения сохранятся/)).toBeInTheDocument();
  expect(api.delete).not.toHaveBeenCalled();
  fireEvent.click(within(dialog).getByRole('button', { name: 'Удалить из команды' }));
  await waitFor(() =>
    expect(within(dialog).getByRole('alert')).toHaveTextContent('Участник уже изменён'),
  );
  expect(api.delete).toHaveBeenCalledWith('/business/employees/2', { expected_auth_version: 4 });
  expect(screen.getByRole('dialog')).toBeInTheDocument();
  vi.mocked(api.delete).mockResolvedValueOnce({ data: {} });
  fireEvent.click(within(dialog).getByRole('button', { name: 'Удалить из команды' }));
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  expect(await screen.findByRole('status')).toHaveTextContent('История обучения сохранена');
});

it('shows removed participants separately and restores with their current version', async () => {
  const base = vi.mocked(api.get).getMockImplementation()!;
  vi.mocked(api.get).mockImplementation(async (path) => {
    const result = await base(path);
    if (path.includes('/employees') && path.includes('removed=true'))
      return {
        data: {
          total: 1,
          items: [
            {
              id: 2,
              full_name: 'Иван',
              organization_role: 'member',
              is_active: false,
              auth_version: 5,
              organization_removed_at: '2026-11-03T00:00:00Z',
            },
          ],
        },
      } as never;
    return result;
  });
  vi.mocked(api.post).mockResolvedValue({ data: {} });
  open('/company?tab=employees');
  fireEvent.click(await screen.findByLabelText('Удалённые участники'));
  await screen.findByText('Удалён из команды');
  fireEvent.click(screen.getByRole('button', { name: 'Настроить доступ: Иван' }));
  expect(screen.queryByRole('button', { name: 'Сохранить имя' })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Восстановить в команде' }));
  fireEvent.click(screen.getByRole('button', { name: 'Восстановить' }));
  await waitFor(() =>
    expect(api.post).toHaveBeenCalledWith('/business/employees/2/restore', {
      expected_auth_version: 5,
    }),
  );
});

it('deletes a regulation from its position with revision protection and explains preserved results', async () => {
  vi.mocked(api.delete).mockResolvedValue({ data: {} });
  open('/company/positions/10');
  fireEvent.click(await screen.findByLabelText('Действия: Поддержка клиентов'));
  fireEvent.click(screen.getByRole('button', { name: 'Удалить регламент' }));
  const dialog = screen.getByRole('dialog', { name: 'Удалить регламент «Поддержка клиентов»?' });
  expect(
    within(dialog).getByText(/Уже выданные материалы, ответы и результаты/),
  ).toBeInTheDocument();
  expect(api.delete).not.toHaveBeenCalled();
  fireEvent.click(within(dialog).getByRole('button', { name: 'Удалить регламент' }));
  await waitFor(() => expect(api.delete).toHaveBeenCalledWith('/courses/50?expected_revision=4'));
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
});
it('manager creates a named regulation without curriculum settings', async () => {
  state.role = 'manager';
  vi.mocked(api.post).mockResolvedValue({ data: { url: '/express?course=51&step=1' } });
  open();
  fireEvent.click(await screen.findByRole('button', { name: 'Открыть должность' }));
  fireEvent.click(await screen.findByRole('button', { name: 'Добавить регламент' }));
  expect(screen.getByLabelText('Название регламента')).toHaveValue('');
  fireEvent.change(screen.getByLabelText('Название регламента'), {
    target: { value: '01. Сервис' },
  });
  fireEvent.change(screen.getByLabelText('Что регулирует документ'), {
    target: { value: 'Общение с клиентами' },
  });
  expect(screen.queryByRole('spinbutton')).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Добавить материалы' }));
  await screen.findByRole('heading', { name: 'Course wizard' });
  expect(api.post).toHaveBeenCalledWith(
    '/business/positions/10/regulations',
    expect.objectContaining({ expected_position_revision: 3, title: '01. Сервис', language: 'ru' }),
  );
});
it('manager cannot appoint another manager and changes employee position with conflict protection', async () => {
  state.role = 'manager';
  vi.mocked(api.put).mockResolvedValue({ data: {} });
  open();
  fireEvent.click(screen.getByRole('tab', { name: 'Сотрудники' }));
  fireEvent.click(await screen.findByRole('button', { name: 'Настроить доступ: Иван' }));
  const picker = await screen.findByLabelText('Должность: employee@example.test');
  await waitFor(() => expect(picker).toBeEnabled());
  expect(screen.queryByRole('button', { name: 'Назначить управляющим' })).not.toBeInTheDocument();
  fireEvent.change(picker, { target: { value: '10' } });
  await waitFor(() =>
    expect(api.put).toHaveBeenCalledWith('/business/employees/2/position', {
      position_id: 10,
      expected_position_id: null,
    }),
  );
});
it('a revision conflict preserves the edited job profile for correction', async () => {
  vi.mocked(api.put).mockRejectedValue(new Error('Должность уже изменена'));
  open();
  fireEvent.click(await screen.findByLabelText('Действия: Специалист поддержки'));
  fireEvent.click(await screen.findByRole('button', { name: 'Изменить' }));
  const dialog = screen.getByRole('dialog');
  fireEvent.click(within(dialog).getByText('Обязанности и навыки'));
  fireEvent.change(within(dialog).getByLabelText('Основные обязанности'), {
    target: { value: 'Мой подробный черновик' },
  });
  fireEvent.click(within(dialog).getByRole('button', { name: 'Сохранить должность' }));
  await screen.findByRole('alert');
  expect(screen.getByLabelText('Основные обязанности')).toHaveValue('Мой подробный черновик');
});
it('assigns a published course only after explicit confirmation', async () => {
  vi.mocked(api.post).mockResolvedValue({ data: { created: 1, already_assigned: 0 } });
  open();
  fireEvent.click(await screen.findByRole('button', { name: 'Открыть должность' }));
  fireEvent.click(await screen.findByRole('button', { name: 'Назначить команде' }));
  expect(api.post).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Назначить регламент' }));
  expect(await screen.findByRole('status')).toHaveTextContent('Назначено: 1');
  expect(api.post).toHaveBeenCalledWith('/business/positions/10/regulations/50/assign', {
    expected_revision: 3,
  });
});

it('opens a position directly after reload and preserves material names', async () => {
  state.role = 'manager';
  open('/company/positions/10');
  expect(await screen.findByRole('heading', { name: 'Поддержка клиентов' })).toBeInTheDocument();
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Открыть регламент' })).toHaveAttribute(
    'href',
    '/courses/50/edit?position=10',
  );
});

it('owner starts with company dashboard and every manager team', async () => {
  open('/company');
  expect(
    await screen.findByRole('heading', { name: 'Руководители и их команды' }),
  ).toBeInTheDocument();
  expect(await screen.findByText('Анна')).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Кандидаты ↗' })).toHaveAttribute(
    'href',
    '/company?tab=candidates&manager_id=8',
  );
  expect(screen.getByRole('link', { name: 'Управлять руководителями ↗' })).toBeInTheDocument();
});

it('manager invites a candidate into their own team without manager controls', async () => {
  state.role = 'manager';
  vi.mocked(api.post).mockResolvedValue({
    data: { url: 'https://example.test/invite#token=candidate', mail_status: 'queued' },
  });
  open('/company?tab=candidates');
  fireEvent.click(await screen.findByRole('button', { name: 'Добавить кандидата' }));
  expect(screen.getByLabelText('Роль')).toHaveValue('candidate');
  expect(screen.queryByRole('option', { name: 'Руководитель' })).not.toBeInTheDocument();
  expect(screen.queryByLabelText('Руководитель')).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Пригласить по почте' }));
  fireEvent.change(screen.getByLabelText('Электронная почта'), {
    target: { value: 'candidate@example.test' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Создать приглашение' }));
  await screen.findByLabelText('Invitation URL');
  expect(api.post).toHaveBeenCalledWith(
    '/business/invitations',
    expect.objectContaining({ role: 'candidate', manager_id: null }),
  );
});

it('candidate conversion and owner reporting-line changes use current versions', async () => {
  vi.mocked(api.put).mockResolvedValue({ data: {} });
  open('/company?tab=candidates');
  fireEvent.click(await screen.findByRole('button', { name: 'Настроить доступ: Иван' }));
  fireEvent.click(await screen.findByRole('button', { name: 'Принять в сотрудники' }));
  fireEvent.click(screen.getByRole('button', { name: 'Подтвердить' }));
  await waitFor(() =>
    expect(api.put).toHaveBeenCalledWith('/business/employees/2/role', {
      role: 'member',
      expected_auth_version: 4,
    }),
  );
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  fireEvent.click(await screen.findByRole('button', { name: 'Настроить доступ: Иван' }));
  fireEvent.change(await screen.findByLabelText('Руководитель: employee@example.test'), {
    target: { value: '' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Подтвердить' }));
  await waitFor(() =>
    expect(api.put).toHaveBeenCalledWith('/business/employees/2/reporting-line', {
      manager_id: null,
      expected_manager_id: 8,
      expected_auth_version: 4,
    }),
  );
});

it('manager can manage job roles and opens invitations only from personnel actions', async () => {
  state.role = 'manager';
  open('/company?tab=positions');
  expect(await screen.findByRole('tab', { name: 'Должности' })).toHaveAttribute(
    'aria-selected',
    'true',
  );
  expect(screen.getByRole('button', { name: 'Добавить должность' })).toBeInTheDocument();
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('tab', { name: 'Сотрудники' }));
  fireEvent.click(screen.getByRole('button', { name: 'Добавить сотрудника' }));
  expect(screen.getByRole('dialog', { name: 'Добавить участника' })).toBeInTheDocument();
});

it('queued mail is not presented as delivered and the invitation remains available to copy', async () => {
  state.role = 'manager';
  vi.mocked(api.post).mockResolvedValue({
    data: { url: 'https://example.test/invite#token=opaque', mail_status: 'queued' },
  });
  open('/company?tab=employees');
  fireEvent.click(await screen.findByRole('button', { name: 'Добавить сотрудника' }));
  fireEvent.click(screen.getByRole('button', { name: 'Пригласить по почте' }));
  fireEvent.change(screen.getByLabelText('Электронная почта'), {
    target: { value: 'new@example.test' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Создать приглашение' }));
  expect(await screen.findByRole('dialog', { name: 'Приглашение готово' })).toBeInTheDocument();
  expect(screen.getByLabelText('Invitation URL')).toHaveValue(
    'https://example.test/invite#token=opaque',
  );
  expect(screen.getByText('Приглашение создано. Письмо готовится к отправке.')).toBeInTheDocument();
  expect(screen.queryByText('Приглашение отправлено на почту')).not.toBeInTheDocument();
});

it('creates an employee with login and password without requiring email or persisting the password', async () => {
  vi.mocked(api.post).mockResolvedValue({ data: { id: 90, username: 'beslim.ivan', email: null } });
  open('/company?tab=employees');
  fireEvent.click(await screen.findByRole('button', { name: 'Добавить сотрудника' }));
  expect(screen.queryByLabelText('Электронная почта')).not.toBeInTheDocument();
  fireEvent.change(screen.getByLabelText('Имя и фамилия'), { target: { value: 'Иван Петров' } });
  fireEvent.change(screen.getByLabelText('Логин'), { target: { value: 'beslim.ivan' } });
  fireEvent.change(screen.getByLabelText('Пароль сотрудника'), {
    target: { value: 'employee-password-2026' },
  });
  expect(JSON.stringify(localStorage)).not.toContain('employee-password-2026');
  fireEvent.click(screen.getByRole('button', { name: 'Создать аккаунт' }));
  await waitFor(() =>
    expect(api.post).toHaveBeenCalledWith('/business/employees', {
      full_name: 'Иван Петров',
      username: 'beslim.ivan',
      password: 'employee-password-2026',
      role: 'member',
      position_id: null,
      manager_id: null,
    }),
  );
  await waitFor(() => expect(screen.queryByLabelText('Пароль сотрудника')).not.toBeInTheDocument());
  const access = within(screen.getByRole('dialog', { name: 'Аккаунт создан' }));
  expect(access.getByLabelText('Логин')).toHaveValue('beslim.ivan');
  expect(access.getByLabelText('Пароль')).toHaveAttribute('type', 'password');
  expect(access.getByRole('link', { name: 'Назначить обучение' })).toHaveAttribute(
    'href',
    '/assignments?user=90',
  );
  expect(JSON.stringify(localStorage)).not.toContain('employee-password-2026');
  expect(JSON.stringify(sessionStorage)).not.toContain('employee-password-2026');
  fireEvent.click(access.getByRole('button', { name: 'Закрыть окно' }));
  fireEvent.click(screen.getByRole('button', { name: 'Добавить сотрудника' }));
  expect(screen.getByLabelText('Пароль сотрудника')).toHaveValue('');
});

it('keeps a successful password reset visible only until the receipt is closed', async () => {
  const get = vi.mocked(api.get).getMockImplementation()!;
  vi.mocked(api.get).mockImplementation(async (path, ...args) => {
    const response = await get(path, ...args);
    if (path.includes('/employees'))
      (response.data as { items: { username?: string }[] }).items[0].username = 'qa.employee';
    return response;
  });
  vi.mocked(api.post).mockResolvedValue({ data: {} });
  open('/company?tab=employees');
  fireEvent.click(await screen.findByRole('button', { name: 'Настроить доступ: Иван' }));
  fireEvent.change(screen.getByLabelText('Новый пароль сотрудника'), {
    target: { value: 'New-QA-Password-12' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Задать новый пароль' }));
  const dialog = await screen.findByRole('dialog', { name: 'Пароль обновлён' });
  expect(api.post).toHaveBeenCalledWith('/business/employees/2/password', {
    new_password: 'New-QA-Password-12',
    expected_auth_version: 4,
  });
  fireEvent.click(within(dialog).getByRole('button', { name: 'Показать пароль' }));
  expect(within(dialog).getByLabelText('Пароль')).toHaveValue('New-QA-Password-12');
  expect(JSON.stringify(localStorage)).not.toContain('New-QA-Password-12');
  expect(JSON.stringify(sessionStorage)).not.toContain('New-QA-Password-12');
  fireEvent.click(within(dialog).getByRole('button', { name: 'Закрыть окно' }));
  fireEvent.click(screen.getByRole('button', { name: 'Настроить доступ: Иван' }));
  expect(screen.getByLabelText('Новый пароль сотрудника')).toHaveValue('');
});

it('shows reporting line and lets the owner edit a name without replacing membership', async () => {
  vi.mocked(api.patch).mockResolvedValue({ data: { user_id: 2, full_name: 'Иван Петров' } });
  open('/company?tab=employees');
  expect(await screen.findByRole('cell', { name: 'Анна' })).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Настроить доступ: Иван' }));
  fireEvent.change(screen.getByLabelText('Имя и фамилия'), { target: { value: 'Иван Петров' } });
  fireEvent.click(screen.getByRole('button', { name: 'Сохранить имя' }));
  await waitFor(() =>
    expect(api.patch).toHaveBeenCalledWith('/business/employees/2/profile', {
      full_name: 'Иван Петров',
      expected_full_name: 'Иван',
    }),
  );
});
