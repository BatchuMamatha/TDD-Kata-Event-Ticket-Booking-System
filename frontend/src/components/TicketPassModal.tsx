import { Calendar, MapPin, QrCode, X } from 'lucide-react';
import type { BookingWithEvent } from '../types';
import { formatCurrency, formatDateTime } from '../utils/format';

interface TicketPassModalProps {
  booking: BookingWithEvent;
  onClose: () => void;
}

export function TicketPassModal({ booking, onClose }: TicketPassModalProps) {
  const passCode = `PASS-${String(booking.id).padStart(4, '0')}-${booking.eventCode}`;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
      <div
        role="dialog"
        aria-modal="true"
        className="w-full max-w-md overflow-hidden rounded-2xl bg-white shadow-2xl"
      >
        <div className="bg-gradient-to-r from-indigo-600 to-violet-600 p-6 text-white">
          <div className="flex items-start justify-between">
            <div>
              <p className="font-mono text-xs uppercase tracking-widest text-indigo-100">
                Digital Event Pass
              </p>
              <h2 className="mt-1 text-xl font-bold">{booking.eventName}</h2>
            </div>
            <button
              type="button"
              aria-label="Close pass"
              onClick={onClose}
              className="rounded-lg p-1 text-indigo-100 hover:bg-white/10"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div className="space-y-4 p-6">
          <div className="flex items-center justify-between rounded-xl border border-dashed border-slate-300 bg-slate-50 p-4">
            <div>
              <p className="text-xs font-medium uppercase text-slate-400">Pass Reference</p>
              <p className="font-mono text-sm font-bold text-slate-900">{passCode}</p>
              <p className="mt-1 text-xs text-slate-500">
                Admit {booking.tickets} {booking.tickets === 1 ? 'Guest' : 'Guests'}
              </p>
            </div>
            <QrCode className="h-14 w-14 text-slate-800" />
          </div>

          <div className="space-y-2 text-sm text-slate-600">
            <div className="flex items-center gap-2">
              <Calendar className="h-4 w-4 text-indigo-500" />
              <span>{formatDateTime(booking.eventDateTime)}</span>
            </div>
            <div className="flex items-center gap-2">
              <MapPin className="h-4 w-4 text-indigo-500" />
              <span>{booking.venue}</span>
            </div>
          </div>

          <div className="flex items-center justify-between border-t border-slate-100 pt-4 text-sm">
            <span className="text-slate-500">
              Locked Rate: {formatCurrency(booking.unitPrice)} × {booking.tickets}
            </span>
            <span className="text-lg font-bold text-slate-900">
              {formatCurrency(booking.totalPrice)}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
