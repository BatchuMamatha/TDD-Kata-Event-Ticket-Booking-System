import { Pencil, Plus, PlusCircle, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { AddSeatsModal } from '../components/AddSeatsModal';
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
    <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight text-slate-900">Admin Console</h1>
          <p className="mt-1 text-sm text-slate-500">
            Create events, update pricing or schedules, and restock ticket inventory.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setFormModalEvent(null)}
          className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700"
        >
          <Plus className="h-4 w-4" />
          <span>Add Event</span>
        </button>
      </div>

      <section className="mb-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
            Total Events
          </p>
          <p className="mt-2 text-3xl font-extrabold text-slate-900">{events.length}</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
            Upcoming Events
          </p>
          <p className="mt-2 text-3xl font-extrabold text-indigo-600">{upcomingCount}</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
            Available Seats
          </p>
          <p className="mt-2 text-3xl font-extrabold text-emerald-600">{totalSeats}</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
            Sold-Out Events
          </p>
          <p className="mt-2 text-3xl font-extrabold text-rose-600">{soldOutCount}</p>
        </div>
      </section>

      {error && (
        <div className="mb-6 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
            <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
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
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                    Loading events...
                  </td>
                </tr>
              ) : events.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                    No events created yet. Click &ldquo;Add Event&rdquo; to create your first event.
                  </td>
                </tr>
              ) : (
                events.map((event) => (
                  <tr key={event.id} className="hover:bg-slate-50/60">
                    <td className="px-4 py-3.5 font-mono text-xs font-semibold text-slate-700">
                      {event.eventCode}
                    </td>
                    <td className="px-4 py-3.5">
                      <p className="font-semibold text-slate-900">{event.name}</p>
                      <p className="text-xs text-slate-500">{event.venue}</p>
                    </td>
                    <td className="px-4 py-3.5 capitalize text-slate-700">{event.category}</td>
                    <td className="px-4 py-3.5 text-xs text-slate-600">
                      {formatDateTime(event.dateTime)}
                    </td>
                    <td className="px-4 py-3.5 font-semibold text-slate-900">
                      {formatCurrency(event.ticketPrice)}
                    </td>
                    <td className="px-4 py-3.5">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                          event.seatsAvailable === 0
                            ? 'bg-rose-50 text-rose-700'
                            : 'bg-emerald-50 text-emerald-700'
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
                          className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
                        >
                          <PlusCircle className="h-3.5 w-3.5" />
                          <span>Seats</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setFormModalEvent(event)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                          <span>Edit</span>
                        </button>
                        {confirmDeleteId === event.id ? (
                          <button
                            type="button"
                            onClick={() => handleDelete(event.id)}
                            className="rounded-lg bg-rose-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-rose-700"
                          >
                            Confirm
                          </button>
                        ) : (
                          <button
                            type="button"
                            aria-label={`Delete ${event.name}`}
                            onClick={() => setConfirmDeleteId(event.id)}
                            className="inline-flex items-center gap-1 rounded-lg border border-rose-200 px-2.5 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-50"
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
