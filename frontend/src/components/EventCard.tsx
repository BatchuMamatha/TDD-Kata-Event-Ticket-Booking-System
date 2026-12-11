import { Calendar, MapPin, Ticket } from 'lucide-react';
import type { EventItem } from '../types';
import {
  CATEGORY_BADGE_STYLES,
  formatCurrency,
  formatDateTime,
  isEventStarted
} from '../utils/format';

interface EventCardProps {
  event: EventItem;
  onBook: (event: EventItem) => void;
}

export function EventCard({ event, onBook }: EventCardProps) {
  const started = isEventStarted(event.dateTime);
  const soldOut = event.seatsAvailable <= 0;
  const disabled = started || soldOut;
  const sellingFast = !disabled && event.seatsAvailable <= 10;

  const categoryStyle =
    CATEGORY_BADGE_STYLES[event.category.toLowerCase()] ??
    'bg-slate-100 text-slate-700 border-slate-200';

  const statusBadge = started
    ? { label: 'Started', style: 'bg-slate-100 text-slate-600 border-slate-200' }
    : soldOut
      ? { label: 'Sold Out', style: 'bg-rose-50 text-rose-700 border-rose-200' }
      : sellingFast
        ? {
            label: `Selling Fast · ${event.seatsAvailable} left`,
            style: 'bg-amber-50 text-amber-800 border-amber-200'
          }
        : {
            label: `${event.seatsAvailable} seats available`,
            style: 'bg-emerald-50 text-emerald-700 border-emerald-200'
          };

  const buttonLabel = started ? 'Event Started' : soldOut ? 'Sold Out' : 'Book Tickets';

  return (
    <article className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md">
      <div>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <span
            className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold capitalize ${categoryStyle}`}
          >
            {event.category}
          </span>
          <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-xs font-medium text-slate-600">
            {event.eventCode}
          </span>
        </div>

        <h3 className="text-lg font-bold leading-snug text-slate-900">{event.name}</h3>

        <div className="mt-3 space-y-2 text-sm text-slate-600">
          <div className="flex items-center gap-2">
            <Calendar className="h-4 w-4 shrink-0 text-indigo-500" />
            <span>{formatDateTime(event.dateTime)}</span>
          </div>
          <div className="flex items-center gap-2">
            <MapPin className="h-4 w-4 shrink-0 text-indigo-500" />
            <span>{event.venue}</span>
          </div>
        </div>
      </div>

      <div className="mt-5 border-t border-slate-100 pt-4">
        <div className="mb-3 flex items-center justify-between gap-2">
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-slate-400">
              Ticket Price
            </p>
            <p className="text-xl font-bold text-slate-900">{formatCurrency(event.ticketPrice)}</p>
          </div>
          <span className={`rounded-full border px-2.5 py-1 text-xs font-semibold ${statusBadge.style}`}>
            {statusBadge.label}
          </span>
        </div>

        <button
          type="button"
          disabled={disabled}
          onClick={() => onBook(event)}
          className={`inline-flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition ${
            disabled
              ? 'cursor-not-allowed bg-slate-100 text-slate-400'
              : 'bg-indigo-600 text-white shadow-sm hover:bg-indigo-700 active:scale-[0.99]'
          }`}
        >
          <Ticket className="h-4 w-4" />
          <span>{buttonLabel}</span>
        </button>
      </div>
    </article>
  );
}
