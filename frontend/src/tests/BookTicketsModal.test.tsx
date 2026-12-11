import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { BookTicketsModal } from '../components/BookTicketsModal';
import type { EventItem } from '../types';

const sampleEvent: EventItem = {
  id: 12,
  eventCode: 'JAZZ-01',
  name: 'Blue Note Jazz',
  venue: 'Mumbai Dome',
  category: 'concert',
  dateTime: new Date(Date.now() + 86400000 * 5).toISOString(),
  ticketPrice: 50,
  seatsAvailable: 4,
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString()
};

describe('BookTicketsModal', () => {
  it('updates total price as ticket count increments and submits chosen ticket count', async () => {
    const onConfirm = vi.fn().mockResolvedValue(undefined);
    const onClose = vi.fn();
    const user = userEvent.setup();

    render(<BookTicketsModal event={sampleEvent} onConfirm={onConfirm} onClose={onClose} />);

    expect(screen.getByText('$50.00')).toBeInTheDocument();

    const plusButton = screen.getByRole('button', { name: /increase tickets/i });
    await user.click(plusButton);
    await user.click(plusButton);

    expect(screen.getByText('$150.00')).toBeInTheDocument();

    const confirmBtn = screen.getByRole('button', { name: /confirm booking/i });
    await user.click(confirmBtn);

    expect(onConfirm).toHaveBeenCalledWith(12, 3);
  });
});
