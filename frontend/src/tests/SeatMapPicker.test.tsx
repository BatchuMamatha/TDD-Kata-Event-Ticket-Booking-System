import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { SeatMapPicker } from '../components/SeatMapPicker';
import type { EventItem } from '../types';

const upcomingEvent: EventItem = {
  id: 5,
  eventCode: 'NEON-01',
  name: 'Neon Monsoon Live',
  venue: 'Mumbai Arena',
  category: 'concert',
  dateTime: new Date(Date.now() + 86400000 * 10).toISOString(),
  ticketPrice: 100,
  seatsAvailable: 64,
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString()
};

describe('SeatMapPicker', () => {
  it('picks best contiguous seats, locks for 5 minutes, and confirms booking with exact ticket count', async () => {
    const onConfirmBooking = vi.fn().mockResolvedValue(undefined);
    const onToast = vi.fn();
    const user = userEvent.setup();

    const { container } = render(
      <SeatMapPicker
        event={upcomingEvent}
        onConfirmBooking={onConfirmBooking}
        onToast={onToast}
      />
    );

    expect(screen.getByText(/Held by another guest/i)).toBeInTheDocument();
    expect(container.querySelectorAll('.seat.held').length).toBeGreaterThan(0);

    const lockBtn = screen.getByRole('button', { name: /lock seats/i });
    expect(lockBtn).toBeDisabled();

    await user.click(screen.getByRole('button', { name: /find best seats/i }));

    expect(screen.getByText('$200.00')).toBeInTheDocument();
    expect(lockBtn).toBeEnabled();

    await user.click(lockBtn);
    expect(screen.getByText('05:00')).toBeInTheDocument();

    const confirmBtn = screen.getByRole('button', { name: /confirm booking/i });
    await user.click(confirmBtn);

    expect(onConfirmBooking).toHaveBeenCalledWith(5, 2);
  });
});
