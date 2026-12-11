import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { MyBookingsPage } from '../pages/MyBookingsPage';
import * as api from '../services/api';
import type { BookingWithEvent } from '../types';

vi.mock('../services/api', () => ({
  getMyBookings: vi.fn(),
  cancelBooking: vi.fn()
}));

const futureIso = new Date(Date.now() + 86400000 * 5).toISOString();
const pastIso = new Date(Date.now() - 86400000 * 2).toISOString();

const mockBookings: BookingWithEvent[] = [
  {
    id: 1,
    userId: 10,
    eventId: 1,
    eventCode: 'LIVE-1',
    eventName: 'Upcoming Rock Show',
    venue: 'Arena A',
    category: 'concert',
    eventDateTime: futureIso,
    tickets: 2,
    unitPrice: 60,
    totalPrice: 120,
    bookedAt: new Date().toISOString(),
    status: 'confirmed'
  },
  {
    id: 2,
    userId: 10,
    eventId: 2,
    eventCode: 'OLD-1',
    eventName: 'Past Theatre Night',
    venue: 'Stage B',
    category: 'theatre',
    eventDateTime: pastIso,
    tickets: 1,
    unitPrice: 40,
    totalPrice: 40,
    bookedAt: new Date().toISOString(),
    status: 'confirmed'
  },
  {
    id: 3,
    userId: 10,
    eventId: 3,
    eventCode: 'CAN-1',
    eventName: 'Cancelled Jazz',
    venue: 'Hall C',
    category: 'concert',
    eventDateTime: futureIso,
    tickets: 1,
    unitPrice: 50,
    totalPrice: 50,
    bookedAt: new Date().toISOString(),
    status: 'cancelled'
  }
];

describe('MyBookingsPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('lists bookings and only allows cancelling confirmed upcoming bookings', async () => {
    vi.mocked(api.getMyBookings).mockResolvedValue(mockBookings);
    vi.mocked(api.cancelBooking).mockResolvedValue({ ...mockBookings[0], status: 'cancelled' });
    const user = userEvent.setup();

    render(
      <MemoryRouter>
        <MyBookingsPage />
      </MemoryRouter>
    );

    expect(await screen.findByText('Upcoming Rock Show')).toBeInTheDocument();
    expect(screen.getByText('Past Theatre Night')).toBeInTheDocument();
    expect(screen.getByText('Cancelled Jazz')).toBeInTheDocument();

    const cancelButtons = screen.getAllByRole('button', { name: /cancel booking/i });
    expect(cancelButtons).toHaveLength(1);

    await user.click(cancelButtons[0]);
    const confirmCancelBtn = await screen.findByRole('button', { name: /confirm cancel/i });
    await user.click(confirmCancelBtn);

    await waitFor(() => {
      expect(api.cancelBooking).toHaveBeenCalledWith(1);
    });
  });
});
