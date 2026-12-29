import type { BookingSession } from "@/lib/bookingTypes";

type GuardResult = { allow: true } | { allow: false; redirectTo: string };

export function requireItinerary(session: BookingSession): GuardResult {
  if (session.selectedItinerary) return { allow: true };
  // We don't know the existing results route here; default to dashboard
  return { allow: false, redirectTo: "/dashboard" };
}

export function requirePassengers(session: BookingSession): GuardResult {
  if (!session.selectedItinerary) return requireItinerary(session);
  if (session.passengers.length > 0) return { allow: true };
  return { allow: false, redirectTo: "/booking/passengers" };
}

export function requireBookingResult(session: BookingSession): GuardResult {
  if (session.bookingResult) return { allow: true };
  if (!session.selectedItinerary) return requireItinerary(session);
  if (session.passengers.length > 0) return { allow: false, redirectTo: "/booking/review" };
  return { allow: false, redirectTo: "/booking/passengers" };
}
