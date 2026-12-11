import { RotateCcw, Search, SlidersHorizontal } from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { BookTicketsModal } from '../components/BookTicketsModal';
import { ErrorBanner } from '../components/ErrorBanner';
import { EventCard } from '../components/EventCard';
import { SeatMapPicker } from '../components/SeatMapPicker';
import { bookTickets, getEvents, searchEvents } from '../services/api';
import type { EventItem, SearchFilters } from '../types';

const CATEGORY_CHIPS = ['All', 'Concert', 'Conference', 'Sports', 'Theatre'];

const EMPTY_FILTERS: SearchFilters = {
  name: '',
  venue: '',
  category: '',
  startDate: '',
  endDate: '',
  minPrice: '',
  maxPrice: ''
};

export function EventsDashboardPage() {
  const [events, setEvents] = useState<EventItem[]>([]);
  const [selectedEventId, setSelectedEventId] = useState<number | null>(null);
  const [filters, setFilters] = useState<SearchFilters>(EMPTY_FILTERS);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [modalEvent, setModalEvent] = useState<EventItem | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [showAdvanced, setShowAdvanced] = useState(false);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
  }, []);

  useEffect(() => {
    if (!toastMessage) return;
    const t = window.setTimeout(() => setToastMessage(null), 4500);
    return () => window.clearTimeout(t);
  }, [toastMessage]);

  const syncSelection = useCallback((list: EventItem[]) => {
    setSelectedEventId((prev) => {
      if (prev && list.some((e) => e.id === prev)) {
        return prev;
      }
      return list[0]?.id ?? null;
    });
  }, []);

  const loadUpcoming = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await getEvents();
      setEvents(data);
      syncSelection(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load events');
    } finally {
      setLoading(false);
    }
  }, [syncSelection]);

  useEffect(() => {
    void loadUpcoming();
  }, [loadUpcoming]);

  const runFilteredSearch = useCallback(
    async (nextFilters: SearchFilters) => {
      const hasFilters = Object.values(nextFilters).some((v) => v !== undefined && v !== '');
      setLoading(true);
      setError(null);
      try {
        const data = hasFilters ? await searchEvents(nextFilters) : await getEvents();
        setEvents(data);
        syncSelection(data);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Search failed');
      } finally {
        setLoading(false);
      }
    },
    [syncSelection]
  );

  const handleCategoryChip = (chip: string) => {
    const nextCategory = chip === 'All' ? '' : chip.toLowerCase();
    const nextFilters = { ...filters, category: nextCategory };
    setFilters(nextFilters);
    void runFilteredSearch(nextFilters);
  };

  const handleSearch = (e: FormEvent) => {
    e.preventDefault();
    void runFilteredSearch(filters);
  };

  const handleClear = () => {
    setFilters(EMPTY_FILTERS);
    void loadUpcoming();
  };

  const handleConfirmBooking = async (eventId: number, tickets: number) => {
    await bookTickets(eventId, tickets);
    const bookedEvent = events.find((e) => e.id === eventId);
    setModalEvent(null);
    showToast(
      `Booked ${tickets} ${tickets === 1 ? 'ticket' : 'tickets'} for ${
        bookedEvent?.name ?? 'event'
      }! View your pass in My bookings.`
    );
    await runFilteredSearch(filters);
  };

  const activeCategoryChip = filters.category
    ? CATEGORY_CHIPS.find((c) => c.toLowerCase() === filters.category?.toLowerCase()) ?? 'All'
    : 'All';

  const hasActiveFilters = Object.values(filters).some((v) => v !== undefined && v !== '');
  const selectedEvent = events.find((e) => e.id === selectedEventId) ?? events[0] ?? null;

  return (
    <main className="mx-auto max-w-6xl px-5 pb-16">
      <section className="pt-2 pb-6">
        <h1 className="max-w-[13ch] text-[clamp(40px,7vw,84px)] font-extrabold tracking-[-2px] text-[var(--ink)]">
          Pick your seat.{' '}
          <span className="inline-block -rotate-2 rounded-lg bg-[var(--sun)] px-2 text-[#1b1464]">
            Keep it
          </span>{' '}
          for 5 minutes.
        </h1>
        <p className="mt-4 max-w-[52ch] text-[var(--muted)]">
          See every seat live, lock yours with a visible countdown timer, and know the full price
          before you click. No fees added at the end.
        </p>
      </section>

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2" role="group" aria-label="Filter events">
          {CATEGORY_CHIPS.map((chip) => (
            <button
              key={chip}
              type="button"
              aria-pressed={activeCategoryChip === chip}
              onClick={() => handleCategoryChip(chip)}
              className="riso-chip text-sm"
            >
              {chip}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => setShowAdvanced((prev) => !prev)}
          className="riso-btn-alt inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold"
        >
          <SlidersHorizontal className="h-3.5 w-3.5" />
          <span>{showAdvanced ? 'Hide search' : 'Search & price range'}</span>
        </button>
      </div>

      {showAdvanced && (
        <section className="riso-card mb-6 p-4">
          <form onSubmit={handleSearch} className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-6">
            <div className="relative lg:col-span-2">
              <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-[var(--muted)]" />
              <input
                type="text"
                value={filters.name ?? ''}
                onChange={(e) => setFilters((f) => ({ ...f, name: e.target.value }))}
                placeholder="Search event name..."
                className="w-full rounded-xl border-2 border-[var(--line)] bg-[var(--paper)] py-2 pr-3 pl-9 text-sm text-[var(--ink)] focus:border-[var(--ink)] focus:outline-none"
              />
            </div>

            <input
              type="text"
              value={filters.venue ?? ''}
              onChange={(e) => setFilters((f) => ({ ...f, venue: e.target.value }))}
              placeholder="Venue..."
              className="w-full rounded-xl border-2 border-[var(--line)] bg-[var(--paper)] px-3 py-2 text-sm text-[var(--ink)] focus:border-[var(--ink)] focus:outline-none"
            />

            <input
              type="date"
              aria-label="Start date"
              value={filters.startDate ?? ''}
              onChange={(e) => setFilters((f) => ({ ...f, startDate: e.target.value }))}
              className="w-full rounded-xl border-2 border-[var(--line)] bg-[var(--paper)] px-3 py-2 text-sm text-[var(--ink)] focus:border-[var(--ink)] focus:outline-none"
            />

            <input
              type="number"
              min="0"
              value={filters.maxPrice ?? ''}
              onChange={(e) => setFilters((f) => ({ ...f, maxPrice: e.target.value }))}
              placeholder="Max price ($)"
              className="w-full rounded-xl border-2 border-[var(--line)] bg-[var(--paper)] px-3 py-2 text-sm text-[var(--ink)] focus:border-[var(--ink)] focus:outline-none"
            />

            <div className="flex items-center gap-2">
              <button type="submit" className="riso-btn flex-1 py-2 text-xs">
                Search
              </button>
              {hasActiveFilters && (
                <button
                  type="button"
                  aria-label="Reset filters"
                  onClick={handleClear}
                  className="riso-btn-alt p-2"
                >
                  <RotateCcw className="h-4 w-4" />
                </button>
              )}
            </div>
          </form>
        </section>
      )}

      <ErrorBanner message={error} className="mb-6" />

      {loading ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="riso-ev-card h-44 animate-pulse" />
          ))}
        </div>
      ) : events.length === 0 ? (
        <div className="riso-card p-10 text-center">
          <p className="font-display text-2xl font-extrabold text-[var(--ink)]">
            No upcoming events match your filter.
          </p>
          <button type="button" onClick={handleClear} className="riso-btn mt-4 px-5 py-2 text-sm">
            Show all upcoming events
          </button>
        </div>
      ) : (
        <>
          <div className="mb-7 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {events.map((event) => (
              <EventCard
                key={event.id}
                event={event}
                selected={selectedEvent?.id === event.id}
                onSelect={(ev) => setSelectedEventId(ev.id)}
                onBook={(ev) => setModalEvent(ev)}
              />
            ))}
          </div>

          {selectedEvent && (
            <SeatMapPicker
              event={selectedEvent}
              onConfirmBooking={handleConfirmBooking}
              onToast={showToast}
            />
          )}
        </>
      )}

      {modalEvent && (
        <BookTicketsModal
          event={modalEvent}
          onConfirm={handleConfirmBooking}
          onClose={() => setModalEvent(null)}
        />
      )}

      {toastMessage && (
        <div
          role="status"
          className="fixed bottom-5 left-1/2 z-50 w-[min(92vw,460px)] -translate-x-1/2 rounded-2xl border-2 border-[var(--ink)] bg-[var(--ink)] px-4 py-3 text-sm font-semibold text-[var(--paper)] shadow-lg"
        >
          {toastMessage}
        </div>
      )}
    </main>
  );
}
