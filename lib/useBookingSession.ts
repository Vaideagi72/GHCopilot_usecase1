"use client";

import { useExternalStore } from "react";
import type { BookingSession } from "@/lib/bookingTypes";
import { bookingSessionStore } from "@/lib/bookingSession";

function getSnapshot(): BookingSession {
  bookingSessionStore.hydrate();
  return bookingSessionStore.getState();
}

export function useBookingSession(): BookingSession {
  return useExternalStore(bookingSessionStore.subscribe, getSnapshot, getSnapshot);
}
