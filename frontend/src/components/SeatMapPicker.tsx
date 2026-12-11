import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import type { EventItem } from '../types';
import { formatCurrency, formatDateTime, isEventStarted } from '../utils/format';

interface SeatMapPickerProps {
  event: EventItem;
  onConfirmBooking: (eventId: number, tickets: number) => Promise<void>;
  onToast: (message: string) => void;
}

type SeatStatus = 'avail' | 'sold' | 'held';

interface SeatNode {
  key: string;
  row: number;
  index: number;
  rowCount: number;
  x: number;
  y: number;
  section: { name: string; color: string };
  status: SeatStatus;
}

const ROWS = 'ABCDEFGH';
const SECTIONS = [
  { name: 'Front Orchestra', rows: [0, 1], color: '#ff4f81' },
  { name: 'Mezzanine', rows: [2, 3, 4], color: '#ffc93c' },
  { name: 'Balcony', rows: [5, 6, 7], color: '#2bb98e' }
];
const HOLD_DURATION_SEC = 300;
const RING_CIRCUMFERENCE = 169.6;

function buildSeatsForEvent(event: EventItem): SeatNode[] {
  const nodes: Array<Omit<SeatNode, 'status'>> = [];
  for (let row = 0; row < 8; row++) {
    const cnt = 12 + row * 2;
    const radius = 140 + row * 36;
    const section = SECTIONS.find((s) => s.rows.includes(row)) ?? SECTIONS[2];
    for (let i = 0; i < cnt; i++) {
      const angle = ((-62 + (124 * i) / (cnt - 1)) * Math.PI) / 180;
      const x = 400 + radius * Math.sin(angle);
      const y = 95 + radius * Math.cos(angle) * 0.9;
      nodes.push({
        key: `${ROWS[row]}${i + 1}`,
        row,
        index: i,
        rowCount: cnt,
        x,
        y,
        section: { name: section.name, color: section.color }
      });
    }
  }

  const started = isEventStarted(event.dateTime);
  const soldOut = event.seatsAvailable <= 0;
  if (started || soldOut) {
    return nodes.map((node) => ({ ...node, status: 'sold' }));
  }

  const targetAvailable = Math.min(nodes.length, Math.max(0, event.seatsAvailable));
  // Ensure realistic visual 'held' seats by other guests alongside available & sold seats
  const heldCount =
    targetAvailable >= nodes.length - 8
      ? Math.min(12, Math.max(0, nodes.length - Math.min(targetAvailable, nodes.length - 12)))
      : Math.min(20, Math.max(8, Math.round((nodes.length - targetAvailable) * 0.25)));

  const availCount = Math.min(targetAvailable, nodes.length - heldCount);

  let seed = (event.id * 97 + 13) % 2147483647;
  const nextRand = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };

  const order = nodes.map((_, idx) => idx);
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(nextRand() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }

  const availableIndices = new Set(order.slice(0, availCount));
  const heldIndices = new Set(order.slice(availCount, availCount + heldCount));

  return nodes.map((node, idx) => ({
    ...node,
    status: availableIndices.has(idx) ? 'avail' : heldIndices.has(idx) ? 'held' : 'sold'
  }));
}

export function SeatMapPicker({ event, onConfirmBooking, onToast }: SeatMapPickerProps) {
  const [seats, setSeats] = useState<SeatNode[]>(() => buildSeatsForEvent(event));
  const [selectedKeys, setSelectedKeys] = useState<string[]>([]);
  const [needCount, setNeedCount] = useState(2);
  const [locked, setLocked] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(HOLD_DURATION_SEC);
  const [submitting, setSubmitting] = useState(false);
  const [spotlightSection, setSpotlightSection] = useState<string | null>(null);
  const [tooltip, setTooltip] = useState<{ text: string; left: number; top: number } | null>(null);
  const mapRef = useRef<HTMLDivElement | null>(null);
  const selectedKeysRef = useRef<string[]>(selectedKeys);
  selectedKeysRef.current = selectedKeys;
  const lockedRef = useRef(locked);
  lockedRef.current = locked;

  const started = isEventStarted(event.dateTime);
  const soldOut = event.seatsAvailable <= 0;
  const eventUnavailable = started || soldOut;

  // Rebuild seat layout & reset hold timer when event or real seatsAvailable changes
  useEffect(() => {
    setSeats(buildSeatsForEvent(event));
    setSelectedKeys([]);
    setLocked(false);
    setSecondsLeft(HOLD_DURATION_SEC);
  }, [event.id, event.seatsAvailable, event.dateTime]);

  // Live other-guest seat holds animation (blinking yellow held seats)
  useEffect(() => {
    if (eventUnavailable) {
      return;
    }

    const guestTicker = window.setInterval(() => {
      setSeats((prev) => {
        const mineSet = new Set(selectedKeysRef.current);
        const avail = prev.filter((s) => s.status === 'avail' && !mineSet.has(s.key));
        const held = prev.filter((s) => s.status === 'held');
        if (avail.length === 0 && held.length === 0) {
          return prev;
        }

        const next = prev.map((s) => ({ ...s }));
        const byKey = new Map(next.map((s) => [s.key, s]));

        // Release or finalize one held seat into avail or sold (keeping total avail steady)
        if (held.length > 0 && Math.random() < 0.65) {
          const targetHeld = held[Math.floor(Math.random() * held.length)];
          const node = byKey.get(targetHeld.key);
          if (node) {
            node.status = Math.random() < 0.45 ? 'avail' : 'sold';
          }
        }

        // Hold one random open seat by another guest
        if (avail.length > 0) {
          const targetAvail = avail[Math.floor(Math.random() * avail.length)];
          const node = byKey.get(targetAvail.key);
          if (node) {
            node.status = 'held';
          }
        }

        return next;
      });
    }, 3500);

    return () => window.clearInterval(guestTicker);
  }, [event.id, eventUnavailable]);

  // 5-minute countdown ring while seats are locked
  useEffect(() => {
    if (!locked) {
      return;
    }
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(timer);
          setLocked(false);
          setSelectedKeys([]);
          onToast('Your 5-minute hold expired and the seats are open again.');
          return HOLD_DURATION_SEC;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [locked, onToast]);

  const selectedSeats = useMemo(
    () =>
      selectedKeys
        .map((k) => seats.find((s) => s.key === k))
        .filter((s): s is SeatNode => Boolean(s)),
    [selectedKeys, seats]
  );

  const toggleSeat = (seat: SeatNode) => {
    if (eventUnavailable) {
      onToast(started ? 'This event has already started.' : 'This event is sold out.');
      return;
    }
    if (locked) {
      onToast('Release or confirm your currently locked seats first.');
      return;
    }
    if (seat.status === 'held' || seat.status === 'sold') {
      onToast(
        `Seat ${seat.key} is ${
          seat.status === 'held' ? 'on hold by another guest' : 'already sold'
        }. Pick another one.`
      );
      return;
    }
    setSelectedKeys((prev) => {
      if (prev.includes(seat.key)) {
        return prev.filter((k) => k !== seat.key);
      }
      if (prev.length >= event.seatsAvailable) {
        onToast(`Only ${event.seatsAvailable} seats are available for this event.`);
        return prev;
      }
      return [...prev, seat.key];
    });
  };

  const handleFindBestSeats = () => {
    if (eventUnavailable) {
      onToast(started ? 'This event has already started.' : 'This event is sold out.');
      return;
    }
    if (locked) {
      return;
    }
    const cappedNeed = Math.min(needCount, event.seatsAvailable);
    if (cappedNeed <= 0) {
      return;
    }

    let bestRun: SeatNode[] | null = null;
    let bestScore = Number.POSITIVE_INFINITY;

    for (let r = 0; r < 8; r++) {
      const rowSeats = seats.filter((s) => s.row === r);
      for (let i = 0; i + cappedNeed <= rowSeats.length; i++) {
        const run = rowSeats.slice(i, i + cappedNeed);
        if (run.every((s) => s.status === 'avail')) {
          const mid = run[0].index + (cappedNeed - 1) / 2;
          const dist = Math.abs(mid - (rowSeats.length - 1) / 2) + r * 1.5;
          if (dist < bestScore) {
            bestScore = dist;
            bestRun = run;
          }
        }
      }
    }

    if (!bestRun) {
      onToast(`No ${cappedNeed} contiguous seats found in one row. Try fewer seats.`);
      return;
    }

    setSelectedKeys(bestRun.map((s) => s.key));
    onToast(
      `Best ${cappedNeed} seats found in Row ${ROWS[bestRun[0].row]}, nearest the centre.`
    );
  };

  const handleSeatKeyDown = (e: KeyboardEvent<SVGGElement>, seat: SeatNode) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      toggleSeat(seat);
      return;
    }

    const moves: Record<string, [number, number]> = {
      ArrowLeft: [0, -1],
      ArrowRight: [0, 1],
      ArrowUp: [-1, 0],
      ArrowDown: [1, 0]
    };
    const delta = moves[e.key];
    if (!delta) {
      return;
    }
    e.preventDefault();

    const nextRow = Math.max(0, Math.min(7, seat.row + delta[0]));
    const rowSeats = seats.filter((s) => s.row === nextRow);
    const nextIndex = delta[0]
      ? Math.round((seat.index / (seat.rowCount - 1)) * (rowSeats.length - 1))
      : Math.max(0, Math.min(rowSeats.length - 1, seat.index + delta[1]));

    const target = rowSeats[nextIndex];
    const el = mapRef.current?.querySelector<SVGGElement>(`[data-seat-key="${target.key}"]`);
    el?.focus();
  };

  const handleLockSeats = () => {
    if (selectedSeats.length === 0 || eventUnavailable) {
      return;
    }
    setSecondsLeft(HOLD_DURATION_SEC);
    setLocked(true);
    onToast('Seats locked. Complete your booking in 5 minutes.');
  };

  const handleReleaseSeats = () => {
    setLocked(false);
    setSecondsLeft(HOLD_DURATION_SEC);
    setSelectedKeys([]);
    onToast('Seats released.');
  };

  const handleConfirm = async () => {
    if (selectedSeats.length === 0) {
      return;
    }
    setSubmitting(true);
    try {
      await onConfirmBooking(event.id, selectedSeats.length);
      setLocked(false);
      setSelectedKeys([]);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Unable to complete booking.');
    } finally {
      setSubmitting(false);
    }
  };

  const formattedTimer = `${String(Math.floor(secondsLeft / 60)).padStart(2, '0')}:${String(
    secondsLeft % 60
  ).padStart(2, '0')}`;
  const dashOffset = RING_CIRCUMFERENCE * (1 - secondsLeft / HOLD_DURATION_SEC);
  const totalCost = selectedSeats.length * event.ticketPrice;

  return (
    <section
      id="seat-map-section"
      aria-label="Interactive amphitheatre seat map"
      className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[1fr_340px]"
    >
      <div ref={mapRef} className="riso-card relative p-4 sm:p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-[var(--muted)]">
              {event.eventCode} · {event.venue}
            </p>
            <h2 className="text-2xl font-extrabold text-[var(--ink)]">{event.name}</h2>
          </div>
          <span className="rounded-full border-2 border-[#1b1464] bg-[var(--sun)] px-3 py-1 text-xs font-bold text-[#1b1464]">
            {formatDateTime(event.dateTime)}
          </span>
        </div>

        <svg
          viewBox="0 0 800 470"
          role="group"
          aria-label="Seat map, use arrow keys to move and Enter or Space to select"
          className="block h-auto w-full"
        >
          <path d="M170 30 Q400 -10 630 30 L600 62 Q400 40 200 62Z" fill="var(--ink)" />
          <text
            x="400"
            y="48"
            textAnchor="middle"
            className="font-display fill-[var(--paper)] text-[15px] font-extrabold"
          >
            STAGE THIS WAY
          </text>

          {seats.map((seat) => {
            const isMine = selectedKeys.includes(seat.key);
            const visualClass = isMine ? 'mine' : seat.status;
            const dimmed = Boolean(spotlightSection && seat.section.name !== spotlightSection);
            const statusText = isMine
              ? 'selected'
              : seat.status === 'avail'
                ? 'available'
                : seat.status === 'held'
                  ? 'held by another guest'
                  : 'sold';
            const label = `Row ${ROWS[seat.row]}, seat ${seat.index + 1}, ${seat.section.name}, ${formatCurrency(
              event.ticketPrice
            )}, ${statusText}`;

            return (
              <g
                key={seat.key}
                data-seat-key={seat.key}
                tabIndex={seat.status === 'sold' ? -1 : 0}
                role="button"
                aria-label={label}
                aria-disabled={seat.status === 'sold'}
                className={`seat ${visualClass} ${dimmed ? 'dim' : ''}`}
                onClick={() => toggleSeat(seat)}
                onKeyDown={(e) => handleSeatKeyDown(e, seat)}
                onMouseEnter={(e) => {
                  const box = mapRef.current?.getBoundingClientRect();
                  const rect = e.currentTarget.getBoundingClientRect();
                  if (!box) return;
                  setTooltip({
                    text: `${seat.key} · ${seat.section.name} · ${formatCurrency(event.ticketPrice)}`,
                    left: rect.left - box.left + rect.width / 2,
                    top: rect.top - box.top
                  });
                }}
                onMouseLeave={() => setTooltip(null)}
              >
                <circle cx={seat.x} cy={seat.y} r="11" />
                {visualClass === 'sold' && (
                  <path
                    d={`M${seat.x - 4} ${seat.y - 4}l8 8m0-8l-8 8`}
                    stroke="var(--paper)"
                    strokeWidth="2"
                  />
                )}
                {visualClass === 'mine' && (
                  <text x={seat.x} y={seat.y + 4}>
                    ✓
                  </text>
                )}
              </g>
            );
          })}
        </svg>

        {tooltip && (
          <div
            style={{ left: tooltip.left, top: tooltip.top, transform: 'translate(-50%, -125%)' }}
            className="pointer-events-none absolute z-10 whitespace-nowrap rounded-lg bg-[var(--ink)] px-2.5 py-1 text-xs font-semibold text-[var(--paper)] shadow-md"
          >
            {tooltip.text}
          </div>
        )}

        <div className="mt-3 flex flex-wrap gap-2">
          {SECTIONS.map((sec) => (
            <button
              key={sec.name}
              type="button"
              onMouseEnter={() => setSpotlightSection(sec.name)}
              onMouseLeave={() => setSpotlightSection(null)}
              onFocus={() => setSpotlightSection(sec.name)}
              onBlur={() => setSpotlightSection(null)}
              className="rounded-xl border-2 border-[var(--line)] px-3 py-1 text-xs font-semibold text-[var(--ink)] transition hover:border-[var(--ink)]"
            >
              <span style={{ color: sec.color }}>●</span> {sec.name} ·{' '}
              {formatCurrency(event.ticketPrice)}
            </button>
          ))}
        </div>

        <div className="mt-3 flex flex-wrap gap-4 text-xs font-medium text-[var(--muted)]">
          <span className="inline-flex items-center gap-1.5">
            <i className="inline-block h-3 w-3 rounded-full border-2 border-[var(--ink)] bg-[var(--card)]" />
            Available
          </span>
          <span className="inline-flex items-center gap-1.5">
            <i className="inline-block h-3 w-3 rounded-full border-2 border-[var(--ink)] bg-[var(--pink)]" />
            Yours
          </span>
          <span className="inline-flex items-center gap-1.5">
            <i className="inline-block h-3 w-3 animate-pulse rounded-full border-2 border-dashed border-[var(--ink)] bg-[var(--sun)]" />
            Held by another guest
          </span>
          <span className="inline-flex items-center gap-1.5">
            <i className="inline-block h-3 w-3 rounded-full bg-[var(--sold)]" />
            Sold
          </span>
        </div>
      </div>

      <aside
        aria-live="polite"
        className="riso-card riso-shadow-pink sticky top-20 p-5"
      >
        <h2 className="text-2xl font-extrabold text-[var(--ink)]">Your seats</h2>

        <div className="my-3 flex flex-wrap items-center gap-2 text-sm font-semibold">
          <span>Need</span>
          <div className="flex items-center rounded-xl border-2 border-[var(--line)] bg-[var(--paper)]">
            <button
              type="button"
              aria-label="Fewer seats"
              disabled={needCount <= 1 || locked}
              onClick={() => setNeedCount((n) => Math.max(1, n - 1))}
              className="w-8 py-1 text-base font-bold disabled:opacity-40"
            >
              −
            </button>
            <b className="min-w-6 text-center">{needCount}</b>
            <button
              type="button"
              aria-label="More seats"
              disabled={needCount >= 8 || locked}
              onClick={() => setNeedCount((n) => Math.min(8, n + 1))}
              className="w-8 py-1 text-base font-bold disabled:opacity-40"
            >
              +
            </button>
          </div>
          <span>together</span>
          <button
            type="button"
            disabled={eventUnavailable || locked}
            onClick={handleFindBestSeats}
            className="rounded-xl border-2 border-[var(--ink)] bg-[var(--mint)] px-3 py-1 text-xs font-bold text-[#06281f] transition hover:brightness-105 disabled:opacity-40"
          >
            Find best seats
          </button>
        </div>

        <div className="space-y-1.5 py-2 text-sm">
          {selectedSeats.length === 0 ? (
            <p className="text-[var(--muted)]">
              {started
                ? 'This event has already started.'
                : soldOut
                  ? 'All seats are sold out for this event.'
                  : 'Tap a seat on the map or click Find best seats.'}
            </p>
          ) : (
            selectedSeats.map((s) => (
              <div key={s.key} className="flex items-center justify-between gap-2">
                <span>
                  Row {ROWS[s.row]}, seat {s.index + 1} ({s.section.name})
                </span>
                <b>{formatCurrency(event.ticketPrice)}</b>
              </div>
            ))
          )}
        </div>

        <div className="mt-2 border-t-2 border-dashed border-[var(--line)] pt-3 text-3xl font-extrabold text-[var(--ink)] font-display">
          {formatCurrency(totalCost)}
        </div>

        {locked && (
          <div className="my-3 flex items-center gap-3 rounded-2xl bg-[var(--paper)] p-3">
            <svg className="h-14 w-14 shrink-0 -rotate-90" viewBox="0 0 64 64">
              <circle cx="32" cy="32" r="27" fill="none" stroke="var(--line)" strokeWidth="7" />
              <circle
                cx="32"
                cy="32"
                r="27"
                fill="none"
                stroke="#ff4f81"
                strokeWidth="7"
                strokeLinecap="round"
                strokeDasharray={RING_CIRCUMFERENCE}
                strokeDashoffset={dashOffset}
                style={{ transition: 'stroke-dashoffset 1s linear' }}
              />
            </svg>
            <div>
              <div className="font-display text-2xl font-extrabold tabular-nums text-[var(--ink)]">
                {formattedTimer}
              </div>
              <p className="text-xs text-[var(--muted)]">
                Your seats are held. Click Confirm booking to lock them in.
              </p>
            </div>
          </div>
        )}

        {!locked ? (
          <button
            type="button"
            disabled={selectedSeats.length === 0 || eventUnavailable}
            onClick={handleLockSeats}
            className="riso-btn mt-3 w-full py-3 text-sm"
          >
            {started
              ? 'Event Started'
              : soldOut
                ? 'Sold Out'
                : 'Lock seats & hold 5 min'}
          </button>
        ) : (
          <div className="mt-3 space-y-2">
            <button
              type="button"
              disabled={submitting}
              onClick={handleConfirm}
              className="riso-btn w-full py-3 text-sm"
            >
              {submitting ? 'Confirming...' : 'Confirm booking'}
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={handleReleaseSeats}
              className="riso-btn-alt w-full py-2.5 text-sm"
            >
              Release seats
            </button>
          </div>
        )}
      </aside>
    </section>
  );
}
