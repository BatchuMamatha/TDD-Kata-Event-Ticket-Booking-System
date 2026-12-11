import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { LoginPage } from '../pages/LoginPage';
import { AuthContext, type AuthContextValue } from '../context/AuthContext';

describe('LoginPage', () => {
  const mockLogin = vi.fn();

  const authValue: AuthContextValue = {
    user: null,
    token: null,
    loading: false,
    login: mockLogin,
    register: vi.fn(),
    logout: vi.fn()
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('submits email and password and renders API error on failure', async () => {
    mockLogin.mockRejectedValueOnce(new Error('Invalid email or password'));
    const user = userEvent.setup();

    render(
      <MemoryRouter>
        <AuthContext.Provider value={authValue}>
          <LoginPage />
        </AuthContext.Provider>
      </MemoryRouter>
    );

    await user.type(screen.getByLabelText(/email/i), 'alex@eventcraft.dev');
    await user.type(screen.getByLabelText(/password/i), 'wrongpass');
    await user.click(screen.getByRole('button', { name: /sign in/i }));

    await waitFor(() => {
      expect(mockLogin).toHaveBeenCalledWith('alex@eventcraft.dev', 'wrongpass');
    });
    expect(await screen.findByText('Invalid email or password')).toBeInTheDocument();
  });
});
