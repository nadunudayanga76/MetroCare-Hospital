import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { LandingPage } from './LandingPage';

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    isAuthenticated: false,
    user: null
  })
}));

vi.mock('@/api/axiosClient', () => ({
  axiosClient: {
    get: vi.fn().mockResolvedValue({
      data: { data: { status: 'ready', database: { connected: true, latencyMs: 42 } } }
    })
  }
}));

describe('LandingPage', () => {
  it('renders hospital hero, Staff Portal Login link, and interactive 7-role explorer', () => {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter>
          <LandingPage />
        </MemoryRouter>
      </QueryClientProvider>
    );

    expect(screen.getByText(/unified hospital operations/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /staff portal login/i })).toHaveAttribute('href', '/login');

    // Interactive role switcher updates workspace preview
    fireEvent.click(screen.getByRole('button', { name: /^doctor$/i }));
    expect(screen.getByText(/doctor workspace/i)).toBeInTheDocument();
  });
});
