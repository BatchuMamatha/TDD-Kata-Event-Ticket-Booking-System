import { Pencil, Plus, PlusCircle, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { AddSeatsModal } from '../components/AddSeatsModal';
import { ErrorBanner } from '../components/ErrorBanner';
import { EventFormModal } from '../components/EventFormModal';
import {
  addSeats,
  createEvent,
  deleteEvent,
  getEvents,
  updateEvent
} from '../services/api';
import type { EventItem, EventPayload } from '../types';
import { formatCurrency, formatDateTime, isEventStarted } from '../utils/format';

export function AdminDashboardPage() {
  const [events, setEvents] = useState<EventItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [formModalEvent, setFormModalEvent] = useState<EventItem | null | undefined>(undefined);
  const [addSeatsEvent, setAddSeatsEvent] = useState<EventItem | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);

  const loadAllEvents = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await getEvents(true);
      setEvents(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load events');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAllEvents();
  }, [loadAllEvents]);

  const handleSaveEvent = async (payload: EventPayload) => {
    if (formModalEvent) {
      await updateEvent(formModalEvent.id, payload);
    } else {
      await createEvent(payload);
    }
    setFormModalEvent(undefined);
    await loadAllEvents();
  };

  const handleAddSeats = async (eventId: number, seats: number) => {
    await addSeats(eventId, seats);
    setAddSeatsEvent(null);
    await loadAllEvents();
  };

  const handleDelete = async (id: number) => {
    setError(null);
    try {
      await deleteEvent(id);
      setConfirmDeleteId(null);
      await loadAllEvents();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete event');
    }
  };

  const upcomingCount = events.filter((e) => !isEventStarted(e.dateTime)).length;
  const totalSeats = events.reduce((sum, e) => sum + e.seatsAvailable, 0);
  const soldOutCount = events.filter((e) => e.seatsAvailable === 0).length;

  return (
    <main className="mx-auto max-w-6xl px-5 pb-16">
      <div className="mb-7 flex flex-wrap items-end justify-between gap-4 pt-2">
        <div>
          <h1 className="text-4xl font-extrabold tracking-tight text-[var(--ink)] sm:text-5xl">
            Admin console
          </h1>
          <p className="mt-2 text-sm text-[var(--muted)]">
            Create events, update pricing or schedules, and restock live inventory.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setFormModalEvent(null)}
          className="riso-btn inline-flex items-center gap-2 px-5 py-2.5 text-sm"
        >
          <Plus className="h-4 w-4" />
          <span>Add Event</span>
        </button>
      </div>

      <section className="mb-8 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="riso-card p-5">
          <p className="text-xs font-bold uppercase tracking-wide text-[var(--muted)]">
            Total Events
          </p>
          <p className="font-display mt-2 text-4xl font-extrabold text-[var(--ink)]">
            {events.length}
          </p>
        </div>
        <div className="riso-card p-5">
          <p className="text-xs font-bold uppercase tracking-wide text-[var(--muted)]">
            Upcoming Events
          </p>
          <p className="font-display mt-2 text-4xl font-extrabold text-[var(--ink)]">
            {upcomingCount}
          </p>
        </div>
        <div className="riso-card bg-[var(--mint)]/20 p-5">
          <p className="text-xs font-bold uppercase tracking-wide text-[var(--muted)]">
            Available Seats
          </p>
          <p className="font-display mt-2 text-4xl font-extrabold text-[var(--mint)]">{totalSeats}</p>
        </div>
        <div className="riso-card bg-[var(--sun)]/40 p-5">
          <p className="text-xs font-bold uppercase tracking-wide text-[var(--muted)]">
            Sold-Out Events
          </p>
          <p className="font-display mt-2 text-4xl font-extrabold text-[var(--pink)]">
            {soldOutCount}
          </p>
        </div>
      </section>

      <ErrorBanner message={error} className="mb-6" />

      <div className="riso-card riso-shadow-ink overflow-hidden">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y-2 divide-[var(--line)] text-left text-sm">
            <thead className="bg-[var(--paper)] text-xs font-extrabold uppercase tracking-wide text-[var(--muted)]">
              <tr>
                <th className="px-4 py-3.5">Code</th>
                <th className="px-4 py-3.5">Event & Venue</th>
                <th className="px-4 py-3.5">Category</th>
                <th className="px-4 py-3.5">Schedule</th>
                <th className="px-4 py-3.5">Price</th>
                <th className="px-4 py-3.5">Seats</th>
                <th className="px-4 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--line)] bg-[var(--card)]">
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-[var(--muted)]">
                    Loading events...
                  </td>
                </tr>
              ) : events.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-[var(--muted)]">
                    No events created yet. Click &ldquo;Add Event&rdquo; to publish your first show.
                  </td>
                </tr>
              ) : (
                events.map((event) => (
                  <tr key={event.id} className="hover:bg-[var(--paper)]/50">
                    <td className="px-4 py-3.5 font-mono text-xs font-bold text-[var(--ink)]">
                      {event.eventCode}
                    </td>
                    <td className="px-4 py-3.5">
                      <p className="font-bold text-[var(--ink)]">{event.name}</p>
                      <p className="text-xs text-[var(--muted)]">{event.venue}</p>
                    </td>
                    <td className="px-4 py-3.5 capitalize">{event.category}</td>
                    <td className="px-4 py-3.5 text-xs text-[var(--muted)]">
                      {formatDateTime(event.dateTime)}
                    </td>
                    <td className="px-4 py-3.5 font-bold text-[var(--ink)]">
                      {formatCurrency(event.ticketPrice)}
                    </td>
                    <td className="px-4 py-3.5">
                      <span
                        className={`rounded-full border border-[var(--ink)] px-2.5 py-0.5 text-xs font-extrabold ${
                          event.seatsAvailable === 0
                            ? 'bg-[var(--pink)] text-white'
                            : 'bg-[var(--mint)]/30 text-[var(--ink)]'
                        }`}
                      >
                        {event.seatsAvailable}
                      </span>
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setAddSeatsEvent(event)}
                          className="inline-flex items-center gap-1 rounded-xl border-2 border-[var(--ink)] bg-[var(--mint)] px-2.5 py-1 text-xs font-bold text-[#06281f]"
                        >
                          <PlusCircle className="h-3.5 w-3.5" />
                          <span>Seats</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setFormModalEvent(event)}
                          className="inline-flex items-center gap-1 rounded-xl border-2 border-[var(--ink)] bg-[var(--paper)] px-2.5 py-1 text-xs font-bold text-[var(--ink)] hover:bg-[var(--sun)] hover:text-[#1b1464]"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                          <span>Edit</span>
                        </button>
                        {confirmDeleteId === event.id ? (
                          <button
                            type="button"
                            onClick={() => handleDelete(event.id)}
                            className="rounded-xl border-2 border-[var(--ink)] bg-[var(--pink)] px-2.5 py-1 text-xs font-bold text-white"
                          >
                            Confirm
                          </button>
                        ) : (
                          <button
                            type="button"
                            aria-label={`Delete ${event.name}`}
                            onClick={() => setConfirmDeleteId(event.id)}
                            className="inline-flex items-center rounded-xl border-2 border-[var(--ink)] bg-[var(--paper)] p-1.5 text-[var(--pink)] hover:bg-[#ffe4ec]"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {formModalEvent !== undefined && (
        <EventFormModal
          initialEvent={formModalEvent}
          onSubmit={handleSaveEvent}
          onClose={() => setFormModalEvent(undefined)}
        />
      )}

      {addSeatsEvent && (
        <AddSeatsModal
          event={addSeatsEvent}
          onConfirm={handleAddSeats}
          onClose={() => setAddSeatsEvent(null)}
        />
      )}
    </main>
  );
}
