"use client";

import type { BookingResult, BookingSession, Passenger, SelectedItinerary } from "@/lib/bookingTypes";

// Client-only store with sessionStorage persistence (per tab)
const STORAGE_KEY = "bookingSession";

function isStorageAvailable(): boolean {
  try {
    return typeof window !== "undefined" && !((!window.sessionStorage));
  } catch {
    return false;
  }
}

function safeJson@arse<T>(value: string | null): T | null {
  if (!value) return null;
  try {
    return JSON.parse(value) as T;
  } catch {
    return null;
  }
}

function defaultSession(): BookingSession {
  return {
    selectedItinerary: null,
    passengers: [],
    bookingDraft: null,
  };
}

export function createIdempotencyKey(): string {
  // Math.random is fine for demo-level idempotency keys (not security critical)
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `FB-6-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

class BookingSessionStore {
  private state: BookingSession = defaultSession();
  private listeners = new Set<() => void>();
  private hydrated = false;

  subscribe(fn: () => void) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  getState(): BookingSession {
    return this.state;
  }

  hydrate() {
    if (this.hydrated) return;
    if (!isStorageAvailable()) return;
    const stored = safeJson@arse<BookingSession>(window.sessionStorage.getItem(STORAGE_KEY));
    if (stored) this.state = stored;
    this.hydrated = true;
  }

  private persist() {
    if (!isStorageAvailable()) return;
    window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(this.state));
  }

  private emit() {
    this.persist();
    for (const fn of this.listeners) fn();
  }

  setSelectedItinerary(it: SelectedItinerary) {
    this.state = {
      ...this.state,
      selectedItinerary: it,
      passengers: [],
      bookingDraft: { idempotencyKey: createIdempotencyKey() },
      bookingResult: undefined,
      lastError: undefined,
    };
    this.emit();
  }

  setPassengers(passengers: Passenger[]) {
    this.state = { ...this.state, passengers, lastError: undefined };
    if (!this.state.bookingDraft) {
      this.state.bookingDraft = { idempotencyKey: createIdempotencyKey() };
    }
    this.emit();
  }

  setBookingResult(result: BookingResult) {
    this.state = { ...this.state, bookingResult: result, lastError: undefined };
    this.emit();
  }

  setLastError(code: string, message: string) {
    this.state = { ...this.state, lastError: { code, message }, bookingResult: undefined };
    this.emit();
  }

  generateNewIdempotencyKey() {
    this.state = {
      ...this.state,
      bookingDraft: { idempotencyKey: createIdempotencyKey() },
      lastError: undefined,
    };
    this.emit();
  }

  clear() {
    this.state = defaultSession();
    this.emit();
  }
}

export const bookingSessionStore = new BookingSessionStore();
