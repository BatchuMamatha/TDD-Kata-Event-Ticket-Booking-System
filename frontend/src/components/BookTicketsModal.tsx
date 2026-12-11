import { Minus, Plus, X } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import type { EventItem } from '../types';
import { formatCurrency, formatDateTime } from '../utils/format';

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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="book-modal-title"
        className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <span className="font-mono text-xs font-semibold text-indigo-600">
              {event.eventCode}
            </span>
            <h2 id="book-modal-title" className="text-xl font-bold text-slate-900">
              {event.name}
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              {event.venue} · {formatDateTime(event.dateTime)}
            </p>
          </div>
          <button
            type="button"
            aria-label="Close booking dialog"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-5">
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-semibold text-slate-800">Number of Tickets</p>
                <p className="text-xs text-slate-500">{event.seatsAvailable} seats remaining</p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  aria-label="Decrease tickets"
                  disabled={tickets <= 1 || submitting}
                  onClick={() => adjustTickets(-1)}
                  className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-100 disabled:opacity-40"
                >
                  <Minus className="h-4 w-4" />
                </button>
                <span className="w-10 text-center text-lg font-bold text-slate-900">
                  {tickets}
                </span>
                <button
                  type="button"
                  aria-label="Increase tickets"
                  disabled={tickets >= event.seatsAvailable || submitting}
                  onClick={() => adjustTickets(1)}
                  className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-100 disabled:opacity-40"
                >
                  <Plus className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between border-t border-slate-100 pt-4">
            <span className="text-sm font-medium text-slate-600">
              Total ({tickets} × {formatCurrency(event.ticketPrice)})
            </span>
            <span className="text-2xl font-bold text-indigo-700">{formatCurrency(total)}</span>
          </div>

          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
              {error}
            </div>
          )}

          <div className="flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700 disabled:opacity-60"
            >
              {submitting ? 'Confirming...' : 'Confirm Booking'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
