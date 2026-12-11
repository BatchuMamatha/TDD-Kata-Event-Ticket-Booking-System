import { useCallback, useEffect, useState } from 'react';
import { ErrorBanner } from '../components/ErrorBanner';
import { QrCodeSvg } from '../components/QrCodeSvg';
import { cancelBooking, getMyBookings } from '../services/api';
import type { BookingWithEvent } from '../types';
import { formatCurrency, formatDateTime, isEventStarted } from '../utils/format';

export function MyBookingsPage() {
  const [bookings, setBookings] = useState<BookingWithEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [confirmingId, setConfirmingId] = useState<number | null>(null);
  const [cancellingId, setCancellingId] = useState<number | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const loadBookings = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await getMyBookings();
      setBookings(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load bookings');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadBookings();
  }, [loadBookings]);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 3500);
    return () => window.clearTimeout(t);
  }, [toast]);

  const handleConfirmCancel = async (bookingId: number) => {
    setCancellingId(bookingId);
    setError(null);
    try {
      await cancelBooking(bookingId);
      setBookings((prev) =>
        prev.map((item) => (item.id === bookingId ? { ...item, status: 'cancelled' } : item))
      );
      setConfirmingId(null);
      setToast('Booking cancelled. Your seats are open again.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to cancel booking');
    } finally {
      setCancellingId(null);
    }
  };

  const handleCopyPassId = (passCode: string) => {
    navigator.clipboard?.writeText(passCode).catch(() => {});
    setToast(`Ticket ID ${passCode} copied.`);
  };

  return (
    <main className="mx-auto max-w-6xl px-5 pb-16">
      <div className="mb-7 flex flex-wrap items-end justify-between gap-4 pt-2">
        <div>
          <h1 className="text-4xl font-extrabold tracking-tight text-[var(--ink)] sm:text-5xl">
            My bookings
          </h1>
          <p className="mt-2 text-sm text-[var(--muted)]">
            Your perforated event passes, locked ticket totals, and pre-event cancellations.
          </p>
        </div>
        <div className="rounded-full border-2 border-[var(--ink)] bg-[var(--card)] px-4 py-1.5 text-sm font-bold text-[var(--ink)]">
          Total Passes: {bookings.length}
        </div>
      </div>

      <ErrorBanner message={error} className="mb-6" />

      {loading ? (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          {[1, 2].map((n) => (
            <div key={n} className="riso-card h-44 animate-pulse" />
          ))}
        </div>
      ) : bookings.length === 0 ? (
        <div className="riso-card p-10 text-center">
          <p className="font-display text-2xl font-extrabold text-[var(--ink)]">No passes yet.</p>
          <p className="mt-1 text-sm text-[var(--muted)]">
            Pick seats on the Events tab and your perforated pass appears here.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          {bookings.map((booking) => {
            const started = isEventStarted(booking.eventDateTime);
            const isCancelled = booking.status === 'cancelled';
            const canCancel = booking.status === 'confirmed' && !started;
            const passCode = `EC-${String(booking.id).padStart(4, '0')}-${booking.eventCode}`;

            return (
              <article
                key={booking.id}
                className={`riso-pass ${isCancelled ? 'opacity-70 saturate-50' : ''}`}
              >
                <div className="p-4">
                  <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
                    <span className="capitalize">
                      {booking.category} · {formatDateTime(booking.eventDateTime)}
                    </span>
                    <span
                      className={`rounded-full border border-[var(--ink)] px-2 py-0.5 text-[10px] font-extrabold uppercase ${
                        isCancelled ? 'bg-[#ffe4ec] text-[#9d0b3a]' : 'bg-white text-[var(--ink)]'
                      }`}
                    >
                      {booking.status}
                    </span>
                  </div>

                  <h2 className="mt-1.5 text-2xl font-extrabold text-[var(--ink)]">
                    {booking.eventName}
                  </h2>

                  <p className="mt-1 text-xs font-medium text-[var(--ink)]/80">{booking.venue}</p>

                  <div className="font-display mt-3 text-xl font-extrabold text-[var(--ink)]">
                    {booking.tickets} {booking.tickets === 1 ? 'Ticket' : 'Tickets'} · Paid{' '}
                    {formatCurrency(booking.totalPrice)}
                  </div>
                  <p className="text-xs text-[var(--ink)]/75">
                    Pass {passCode} ({formatCurrency(booking.unitPrice)} each)
                  </p>

                  <div className="mt-3 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => handleCopyPassId(passCode)}
                      className="rounded-xl border-2 border-[var(--ink)] bg-white/70 px-3 py-1 text-xs font-bold text-[var(--ink)] hover:bg-white"
                    >
                      Copy ticket ID
                    </button>

                    {canCancel &&
                      (confirmingId === booking.id ? (
                        <>
                          <button
                            type="button"
                            disabled={cancellingId === booking.id}
                            onClick={() => handleConfirmCancel(booking.id)}
                            className="rounded-xl border-2 border-[var(--ink)] bg-[var(--pink)] px-3 py-1 text-xs font-bold text-white"
                          >
                            {cancellingId === booking.id ? 'Cancelling...' : 'Confirm Cancel'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmingId(null)}
                            className="rounded-xl border-2 border-[var(--ink)] bg-white px-3 py-1 text-xs font-bold text-[var(--ink)]"
                          >
                            Keep
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmingId(booking.id)}
                          className="rounded-xl border-2 border-[var(--ink)] bg-transparent px-3 py-1 text-xs font-bold text-[var(--ink)] hover:bg-white/60"
                        >
                          Cancel booking
                        </button>
                      ))}
                  </div>
                </div>

                <div className="riso-pass-stub grid place-items-center p-3">
                  <QrCodeSvg seedValue={passCode} size={96} />
                </div>
              </article>
            );
          })}
        </div>
      )}

      {toast && (
        <div
          role="status"
          className="fixed bottom-5 left-1/2 z-50 w-[min(92vw,440px)] -translate-x-1/2 rounded-2xl border-2 border-[var(--ink)] bg-[var(--ink)] px-4 py-3 text-sm font-semibold text-[var(--paper)] shadow-lg"
        >
          {toast}
        </div>
      )}
    </main>
  );
}
