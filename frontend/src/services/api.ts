import type {
  AuthResponse,
  BookingRecord,
  BookingWithEvent,
  EventItem,
  EventPayload,
  SearchFilters
} from '../types';

const API_BASE = import.meta.env.VITE_API_URL ?? '/api';
const TOKEN_STORAGE_KEY = 'eventcraft_token';

export class ApiError extends Error {
  constructor(
    message: string,
    public readonly status: number
  ) {
    super(message);
  }
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = localStorage.getItem(TOKEN_STORAGE_KEY);
  const headers = new Headers(options.headers);
  headers.set('Content-Type', 'application/json');
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers
  });

  const payload = await response.json().catch(() => null);
  if (!response.ok) {
    const message =
      payload?.error?.message ?? payload?.message ?? `Request failed (${response.status})`;
    throw new ApiError(message, response.status);
  }

  return payload as T;
}

export function loginApi(email: string, password: string): Promise<AuthResponse> {
  return request<AuthResponse>('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password })
  });
}

export function registerApi(name: string, email: string, password: string): Promise<AuthResponse> {
  return request<AuthResponse>('/auth/register', {
    method: 'POST',
    body: JSON.stringify({ name, email, password })
  });
}

export function getEvents(includePast = false): Promise<EventItem[]> {
  const query = includePast ? '?includePast=true' : '';
  return request<EventItem[]>(`/events${query}`);
}

export function searchEvents(filters: SearchFilters): Promise<EventItem[]> {
  const params = new URLSearchParams();
  Object.entries(filters).forEach(([key, value]) => {
    if (value !== undefined && value !== '') {
      params.set(key, String(value));
    }
  });
  return request<EventItem[]>(`/events/search?${params.toString()}`);
}

export function createEvent(payload: EventPayload): Promise<EventItem> {
  return request<EventItem>('/events', {
    method: 'POST',
    body: JSON.stringify(payload)
  });
}

export function updateEvent(id: number, payload: Partial<EventPayload>): Promise<EventItem> {
  return request<EventItem>(`/events/${id}`, {
    method: 'PUT',
    body: JSON.stringify(payload)
  });
}

export function deleteEvent(id: number): Promise<{ message: string; id: number }> {
  return request<{ message: string; id: number }>(`/events/${id}`, {
    method: 'DELETE'
  });
}

export function addSeats(eventId: number, seats: number): Promise<EventItem> {
  return request<EventItem>(`/events/${eventId}/add-seats`, {
    method: 'POST',
    body: JSON.stringify({ seats })
  });
}

export function bookTickets(eventId: number, tickets: number): Promise<BookingRecord> {
  return request<BookingRecord>(`/events/${eventId}/book`, {
    method: 'POST',
    body: JSON.stringify({ tickets })
  });
}

export function getMyBookings(): Promise<BookingWithEvent[]> {
  return request<BookingWithEvent[]>('/bookings/me');
}

export function cancelBooking(bookingId: number): Promise<BookingRecord> {
  return request<BookingRecord>(`/bookings/${bookingId}/cancel`, {
    method: 'POST'
  });
}
