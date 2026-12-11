import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { EventCard } from '../components/EventCard';
import type { EventItem } from '../types';

const futureIso = (days: number) =>
  new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString();

const pastIso = (days: number) =>
  new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString();

const baseEvent: EventItem = {
  id: 1,
  eventCode: 'CONF-2027',
  name: 'Craft Summit',
  venue: 'Bengaluru Hall',
  category: 'conference',
  dateTime: futureIso(10),
  ticketPrice: 99,
  seatsAvailable: 6,
  createdAt: futureIso(-1),
  updatedAt: futureIso(-1)
};

describe('EventCard', () => {
  it('renders event details, Selling Fast pulse badge, and triggers onBook when clicked', async () => {
    const onBook = vi.fn();
    const user = userEvent.setup();

    render(<EventCard event={baseEvent} onBook={onBook} />);

    expect(screen.getByText('Craft Summit')).toBeInTheDocument();
    expect(screen.getByText('CONF-2027')).toBeInTheDocument();
    expect(screen.getByText(/Selling Fast/i)).toBeInTheDocument();

    const bookBtn = screen.getByRole('button', { name: /book/i });
    expect(bookBtn).toBeEnabled();

    await user.click(bookBtn);
    expect(onBook).toHaveBeenCalledWith(baseEvent);
  });

  it('disables Book button when event is sold out', () => {
    render(<EventCard event={{ ...baseEvent, seatsAvailable: 0 }} onBook={vi.fn()} />);

    expect(screen.getAllByText(/Sold Out/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByRole('button', { name: /sold out/i })).toBeDisabled();
  });

  it('disables Book button when event has already started', () => {
    render(<EventCard event={{ ...baseEvent, dateTime: pastIso(1) }} onBook={vi.fn()} />);

    expect(screen.getAllByText(/Started/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByRole('button', { name: /started/i })).toBeDisabled();
  });
});
