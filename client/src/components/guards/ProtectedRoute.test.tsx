import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { ProtectedRoute } from './ProtectedRoute';

const mockUseAuth = vi.fn();

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => mockUseAuth()
}));

describe('ProtectedRoute RBAC guard', () => {
  it('redirects unauthenticated users to /login', () => {
    mockUseAuth.mockReturnValue({
      isAuthenticated: false,
      isInitializing: false,
      hasPermission: () => false
    });

    render(
      <MemoryRouter initialEntries={['/users']}>
        <Routes>
          <Route path="/login" element={<div>Sign In Screen</div>} />
          <Route
            path="/users"
            element={
              <ProtectedRoute requiredPermissions="users:read">
                <div>Admin Users</div>
              </ProtectedRoute>
            }
          />
        </Routes>
      </MemoryRouter>
    );

    expect(screen.getByText('Sign In Screen')).toBeInTheDocument();
  });

  it('shows Access Restricted (403) when authenticated user lacks required permission', () => {
    mockUseAuth.mockReturnValue({
      isAuthenticated: true,
      isInitializing: false,
      hasPermission: () => false
    });

    render(
      <MemoryRouter initialEntries={['/users']}>
        <Routes>
          <Route
            path="/users"
            element={
              <ProtectedRoute requiredPermissions="users:read">
                <div>Admin Users</div>
              </ProtectedRoute>
            }
          />
        </Routes>
      </MemoryRouter>
    );

    expect(screen.getByText(/access restricted/i)).toBeInTheDocument();
  });
});
