import { Calendar, MapPin, Ticket } from 'lucide-react';
import type { EventItem } from '../types';
import { formatCurrency, formatDateTime, isEventStarted } from '../utils/format';

interface EventCardProps {
  event: EventItem;
  selected?: boolean;
  onSelect?: (event: EventItem) => void;
  onBook: (event: EventItem) => void;
}

export function EventCard({ event, selected = false, onSelect, onBook }: EventCardProps) {
  const started = isEventStarted(event.dateTime);
  const soldOut = event.seatsAvailable <= 0;
  const disabled = started || soldOut;
  const sellingFast = !disabled && event.seatsAvailable <= 10;

  const visualCapacity = Math.max(152, event.seatsAvailable);
  const pct = soldOut || started ? 100 : Math.min(100, Math.max(6, Math.round((100 * event.seatsAvailable) / visualCapacity)));
  const barClass = soldOut || started ? 'bg-[var(--pink)]' : sellingFast ? 'bg-[var(--sun)]' : 'bg-[var(--mint)]';

  const statusText = started
    ? 'Started'
    : soldOut
      ? 'Sold Out'
      : sellingFast
        ? `Selling Fast · ${event.seatsAvailable} left`
        : `${event.seatsAvailable} seats left`;

  const buttonLabel = started ? 'Event Started' : soldOut ? 'Sold Out' : 'Book Tickets';

  return (
    <article
      data-selected={selected}
      onClick={() => onSelect?.(event)}
      className={`riso-ev-card flex flex-col justify-between p-4 ${
        onSelect ? 'cursor-pointer' : ''
      }`}
    >
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--muted)]">
          <span className="font-semibold capitalize">{event.category}</span>
          <span className="rounded-md bg-[var(--paper)] px-2 py-0.5 font-mono font-semibold text-[var(--ink)]">
            {event.eventCode}
          </span>
        </div>

        <h3 className="mt-1.5 text-xl font-extrabold text-[var(--ink)]">{event.name}</h3>

        <div className="mt-2 space-y-1 text-xs text-[var(--muted)]">
          <div className="flex items-center gap-1.5">
            <Calendar className="h-3.5 w-3.5 shrink-0 text-[var(--pink)]" />
            <span>{formatDateTime(event.dateTime)}</span>
          </div>
          <div className="flex items-center gap-1.5">
            <MapPin className="h-3.5 w-3.5 shrink-0 text-[var(--pink)]" />
            <span>{event.venue}</span>
          </div>
        </div>

        <div className="mt-3 h-2 overflow-hidden rounded-full bg-[var(--line)]">
          <div className={`h-full transition-all duration-500 ${barClass}`} style={{ width: `${pct}%` }} />
        </div>
        <div className="mt-1 flex items-center justify-between text-xs">
          <span className="font-semibold text-[var(--muted)]">{statusText}</span>
          <span className="font-display text-base font-extrabold text-[var(--ink)]">
            {formatCurrency(event.ticketPrice)}
          </span>
        </div>
      </div>

      <button
        type="button"
        disabled={disabled}
        onClick={(e) => {
          e.stopPropagation();
          onBook(event);
        }}
        className="riso-btn mt-3 inline-flex w-full items-center justify-center gap-1.5 py-2 text-xs"
      >
        <Ticket className="h-3.5 w-3.5" />
        <span>{buttonLabel}</span>
      </button>
    </article>
  );
}
