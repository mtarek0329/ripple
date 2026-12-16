import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { routes } from '../App';
import { RoleProvider } from '../lib/role';
import { server } from '../mocks/server';

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

function renderAt(path: string) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  return render(
    <QueryClientProvider client={client}>
      <RoleProvider>
        <RouterProvider router={router} />
      </RoleProvider>
    </QueryClientProvider>,
  );
}

const heading = (name: string) => screen.findByRole('heading', { level: 1, name }, { timeout: 4000 });

describe('every route renders against the mock API', () => {
  it('redirects / to the incident list and shows conflicts', async () => {
    renderAt('/');
    await heading('Disruption Incidents');
    expect(await screen.findByText(/Dr\. Hassan is double-booked/, undefined, { timeout: 4000 })).toBeInTheDocument();
    expect(screen.getByRole('navigation', { name: 'Main' })).toBeInTheDocument(); // layout is mounted
  });

  it('shows incident detail with ranked candidates', async () => {
    renderAt('/incidents/conf-hassan-double');
    expect(await screen.findByText(/Candidate resolutions/, undefined, { timeout: 4000 })).toBeInTheDocument();
    expect(await screen.findAllByText(/^Rank \d$/)).toHaveLength(3);
  });

  it('timetable flags the Hassan clash on Monday 10:00', async () => {
    renderAt('/timetable');
    await heading('Timetable Board');
    const row = (await screen.findByText('10:00', { selector: 'td' }, { timeout: 4000 })).closest('tr')!;
    expect(within(row).getAllByLabelText('Conflict').length).toBeGreaterThanOrEqual(2); // CS201 + MATH210
  });

  it('impact panel shows the documented scenario numbers', async () => {
    renderAt('/impact/cand-hassan-a');
    await heading('Impact Panel');
    expect(await screen.findByText('214.5', undefined, { timeout: 4000 })).toBeInTheDocument();
    expect(screen.getByText('22')).toBeInTheDocument();
    expect(screen.getByRole('navigation', { name: 'Candidate views' })).toBeInTheDocument();
  });

  it('heatmap renders cells and the by-course view', async () => {
    renderAt('/heatmap/cand-hassan-a/by-course');
    await heading('Heatmap');
    expect((await screen.findAllByText(/CS201 ↔/, undefined, { timeout: 4000 })).length).toBeGreaterThan(0);
  });

  it('students table paginates and filters consistently', async () => {
    const user = userEvent.setup();
    renderAt('/students/cand-hassan-a');
    await heading('Affected Students');
    expect(await screen.findByText(/page 1 of 3/, undefined, { timeout: 4000 })).toBeInTheDocument(); // 22 rows / 10 per page
    await user.selectOptions(screen.getByLabelText('Filter by status'), 'STRANDED');
    expect(await screen.findByText(/7 of 22 students · page 1 of 1/)).toBeInTheDocument();
  });

  it('settings is gated by the role from /me and edits actually change the draft', async () => {
    const user = userEvent.setup();
    renderAt('/settings');
    await heading('Settings');
    const band = await screen.findByLabelText('LOW below', undefined, { timeout: 4000 });
    await waitFor(() => expect(band).toBeEnabled()); // role arrives from /me (mock = SYSTEM_ADMIN)
    await user.clear(band);
    await user.type(band, '30');
    expect(band).toHaveValue(30);
    expect(screen.getByText(/unsaved changes/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /save/i })).toBeEnabled();
  });
});

describe('timetable drag and drop', () => {
  const conflictChip = async (name: RegExp) => (await screen.findAllByRole('button', { name }, { timeout: 4000 }))[0]!;
  const cellAt = (container: HTMLElement, key: string) => container.querySelector(`td[data-slot="${key}"]`)!;
  const dt = () => ({ setData: () => undefined, getData: () => '', effectAllowed: '', dropEffect: '' });

  it('selecting a conflict shows ranked slots; "Move here" previews the move and clears the clash', async () => {
    const user = userEvent.setup();
    renderAt('/timetable');
    await user.click(await conflictChip(/MATH210 L2.*in conflict/));

    const panel = await screen.findByRole('region', { name: 'Suggested slots' });
    expect(within(panel).getAllByRole('button', { name: /^Move to / }).length).toBeGreaterThanOrEqual(3);
    expect(within(panel).getByText(/slots are blocked/)).toBeInTheDocument();

    await user.click(within(panel).getAllByRole('button', { name: /^Move to / })[0]!);

    expect(await screen.findByRole('status')).toHaveTextContent(/1 proposed move/);
    const row = screen.getByText('10:00', { selector: 'td' }).closest('tr')!;
    expect(within(row).queryAllByLabelText('Conflict')).toHaveLength(0);
    await user.click(screen.getByRole('button', { name: 'Undo last' }));
    await waitFor(() => expect(within(screen.getByText('10:00', { selector: 'td' }).closest('tr')!).getAllByLabelText('Conflict').length).toBeGreaterThanOrEqual(2));
  });

  it('dragging onto a free slot stages the move', async () => {
    const { container } = renderAt('/timetable');
    const chip = await conflictChip(/MATH210 L2.*in conflict/);
    fireEvent.dragStart(chip, { dataTransfer: dt() });
    const target = cellAt(container, '2-14'); // Tue 14:00 — Hassan and the room are free
    fireEvent.dragEnter(target, { dataTransfer: dt() });
    fireEvent.dragOver(target, { dataTransfer: dt() });
    fireEvent.drop(target, { dataTransfer: dt() });

    expect(await screen.findByRole('status')).toHaveTextContent(/1 proposed move/);
    expect(within(cellAt(container, '2-14') as HTMLElement).getByText('MATH210')).toBeInTheDocument();
  });

  it('dropping onto a blocked slot is refused with the reason', async () => {
    const { container } = renderAt('/timetable');
    const chip = await conflictChip(/MATH210 L2.*in conflict/);
    fireEvent.dragStart(chip, { dataTransfer: dt() });
    fireEvent.drop(cellAt(container, '3-14'), { dataTransfer: dt() }); // Hassan teaches CS201 L1 here

    expect(await screen.findByRole('alert')).toHaveTextContent(/Can.t move to Wed 14:00–15:30: Dr\. Hassan is teaching/);
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('viewers can review suggestions but cannot drag or move', async () => {
    server.use(http.get('/api/v1/me', () => HttpResponse.json({ user: { id: 'u', name: 'V', email: 'v@x.edu', role: 'VIEWER' } })));
    const user = userEvent.setup();
    renderAt('/timetable');
    const chip = await conflictChip(/MATH210 L2.*in conflict/);
    expect(chip).toHaveAttribute('draggable', 'false');
    await user.click(chip);
    const panel = await screen.findByRole('region', { name: 'Suggested slots' });
    expect(within(panel).getByText(/Only admins can move meetings/)).toBeInTheDocument();
    for (const b of within(panel).getAllByRole('button', { name: /^Move to / })) expect(b).toBeDisabled();
  });

  it('Enter selects a conflict from the keyboard', async () => {
    renderAt('/timetable');
    const chip = await conflictChip(/CS201 L1.*in conflict/);
    chip.focus();
    await userEvent.keyboard('{Enter}');
    expect(await screen.findByRole('region', { name: 'Suggested slots' })).toBeInTheDocument();
  });
});
