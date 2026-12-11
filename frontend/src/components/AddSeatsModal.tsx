import { PlusCircle, X } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import type { EventItem } from '../types';
import { ErrorBanner } from './ErrorBanner';

interface AddSeatsModalProps {
  event: EventItem;
  onConfirm: (eventId: number, seats: number) => Promise<void>;
  onClose: () => void;
}

export function AddSeatsModal({ event, onConfirm, onClose }: AddSeatsModalProps) {
  const [seats, setSeats] = useState('25');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    const parsed = Number(seats);
    if (!Number.isInteger(parsed) || parsed < 1) {
      setError('Seats to add must be a whole number of at least 1');
      return;
    }

    setSubmitting(true);
    try {
      await onConfirm(event.id, parsed);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to add seats');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1b1464]/55 p-4 backdrop-blur-xs">
      <div role="dialog" aria-modal="true" className="riso-card riso-shadow-ink w-full max-w-sm p-6">
        <div className="flex items-start justify-between">
          <div>
            <p className="font-mono text-xs font-bold text-[var(--pink)]">{event.eventCode}</p>
            <h2 className="text-xl font-extrabold text-[var(--ink)]">Add Seats to {event.name}</h2>
            <p className="mt-1 text-xs text-[var(--muted)]">
              Current availability: <strong>{event.seatsAvailable}</strong> seats
            </p>
          </div>
          <button
            type="button"
            aria-label="Close add seats modal"
            onClick={onClose}
            className="rounded-lg p-1 text-[var(--muted)] hover:bg-[var(--paper)]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label className="mb-1 block text-xs font-bold uppercase tracking-wide text-[var(--muted)]">
              Additional Seats
            </label>
            <input
              type="number"
              required
              min="1"
              step="1"
              value={seats}
              onChange={(e) => setSeats(e.target.value)}
              className="w-full rounded-xl border-2 border-[var(--line)] bg-[var(--paper)] px-3 py-2 text-sm text-[var(--ink)] focus:border-[var(--ink)] focus:outline-none"
            />
          </div>

          <ErrorBanner message={error} />

          <div className="flex justify-end gap-2">
            <button type="button" onClick={onClose} className="riso-btn-alt px-4 py-2 text-sm">
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="riso-btn inline-flex items-center gap-1.5 px-4 py-2 text-sm"
            >
              <PlusCircle className="h-4 w-4" />
              <span>{submitting ? 'Adding...' : 'Add Seats'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
