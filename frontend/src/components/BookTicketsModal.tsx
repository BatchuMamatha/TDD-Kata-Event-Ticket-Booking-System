import { Minus, Plus, X } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import type { EventItem } from '../types';
import { formatCurrency, formatDateTime } from '../utils/format';
import { ErrorBanner } from './ErrorBanner';

interface BookTicketsModalProps {
  event: EventItem;
  onConfirm: (eventId: number, tickets: number) => Promise<void>;
  onClose: () => void;
}

export function BookTicketsModal({ event, onConfirm, onClose }: BookTicketsModalProps) {
  const [tickets, setTickets] = useState(1);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const maxSeats = Math.max(1, event.seatsAvailable);
  const total = tickets * event.ticketPrice;

  const adjustTickets = (delta: number) => {
    setTickets((prev) => Math.min(maxSeats, Math.max(1, prev + delta)));
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await onConfirm(event.id, tickets);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to complete booking');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1b1464]/55 p-4 backdrop-blur-xs">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="book-modal-title"
        className="riso-card riso-shadow-pink w-full max-w-md p-6"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <span className="rounded-md bg-[var(--sun)] px-2 py-0.5 font-mono text-xs font-bold text-[#1b1464]">
              {event.eventCode}
            </span>
            <h2 id="book-modal-title" className="mt-2 text-2xl font-extrabold text-[var(--ink)]">
              {event.name}
            </h2>
            <p className="mt-1 text-sm text-[var(--muted)]">
              {event.venue} · {formatDateTime(event.dateTime)}
            </p>
          </div>
          <button
            type="button"
            aria-label="Close booking dialog"
            onClick={onClose}
            className="rounded-lg p-1 text-[var(--muted)] hover:bg-[var(--paper)] hover:text-[var(--ink)]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-5">
          <div className="rounded-2xl border-2 border-[var(--line)] bg-[var(--paper)] p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-bold text-[var(--ink)]">Number of Tickets</p>
                <p className="text-xs text-[var(--muted)]">{event.seatsAvailable} seats remaining</p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  aria-label="Decrease tickets"
                  disabled={tickets <= 1 || submitting}
                  onClick={() => adjustTickets(-1)}
                  className="flex h-9 w-9 items-center justify-center rounded-xl border-2 border-[var(--ink)] bg-[var(--card)] text-[var(--ink)] hover:bg-[var(--sun)] hover:text-[#1b1464] disabled:opacity-40"
                >
                  <Minus className="h-4 w-4" />
                </button>
                <span className="font-display w-10 text-center text-xl font-extrabold text-[var(--ink)]">
                  {tickets}
                </span>
                <button
                  type="button"
                  aria-label="Increase tickets"
                  disabled={tickets >= event.seatsAvailable || submitting}
                  onClick={() => adjustTickets(1)}
                  className="flex h-9 w-9 items-center justify-center rounded-xl border-2 border-[var(--ink)] bg-[var(--card)] text-[var(--ink)] hover:bg-[var(--sun)] hover:text-[#1b1464] disabled:opacity-40"
                >
                  <Plus className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between border-t-2 border-dashed border-[var(--line)] pt-4">
            <span className="text-sm font-semibold text-[var(--muted)]">
              Total ({tickets} × {formatCurrency(event.ticketPrice)})
            </span>
            <span className="font-display text-3xl font-extrabold text-[var(--ink)]">
              {formatCurrency(total)}
            </span>
          </div>

          <ErrorBanner message={error} />

          <div className="flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="riso-btn-alt px-4 py-2.5 text-sm"
            >
              Cancel
            </button>
            <button type="submit" disabled={submitting} className="riso-btn px-5 py-2.5 text-sm">
              {submitting ? 'Confirming...' : 'Confirm Booking'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
