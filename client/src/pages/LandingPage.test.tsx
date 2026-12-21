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
      data: {
        data: {
          hospitalName: 'MetroCare General Hospital',
          database: { connected: true, latencyMs: 38 },
          stats: {
            departmentsCount: 10,
            doctorsCount: 20,
            wardsCount: 6,
            totalBeds: 24,
            availableBeds: 20,
            labTestsCount: 12
          },
          departments: [],
          doctors: []
        }
      }
    })
  }
}));

describe('LandingPage', () => {
  it('renders editorial hero, quick specialist search, clinical departments toggle, doctors section, Login and Patient Sign Up links', () => {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter>
          <LandingPage />
        </MemoryRouter>
      </QueryClientProvider>
    );

    expect(screen.getByText(/providing top-level connected/i)).toBeInTheDocument();
    expect(screen.getByPlaceholderText(/search doctor name or specialty/i)).toBeInTheDocument();
    expect(screen.getByText(/services we provide/i)).toBeInTheDocument();
    expect(screen.getByText(/meet our specialist doctors/i)).toBeInTheDocument();

    const loginLinks = screen.getAllByRole('link', { name: /^login$/i });
    expect(loginLinks[0]).toHaveAttribute('href', '/login');

    const registerLink = screen.getByRole('link', { name: /create patient account/i });
    expect(registerLink).toHaveAttribute('href', '/register');

    // Expandable clinical departments directory button works
    fireEvent.click(screen.getByRole('button', { name: /view all .* clinical departments/i }));
    expect(screen.getByText(/interventional cardiology, echocardiography/i)).toBeInTheDocument();
  });
});
