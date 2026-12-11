import { PlusCircle, X } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import type { EventItem } from '../types';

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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
      <div role="dialog" aria-modal="true" className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl">
        <div className="flex items-start justify-between">
          <div>
            <p className="font-mono text-xs font-semibold text-indigo-600">{event.eventCode}</p>
            <h2 className="text-lg font-bold text-slate-900">Add Seats to {event.name}</h2>
            <p className="mt-1 text-xs text-slate-500">
              Current availability: <strong>{event.seatsAvailable}</strong> seats
            </p>
          </div>
          <button
            type="button"
            aria-label="Close add seats modal"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600">
              Additional Seats
            </label>
            <input
              type="number"
              required
              min="1"
              step="1"
              value={seats}
              onChange={(e) => setSeats(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>

          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
              {error}
            </div>
          )}

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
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
