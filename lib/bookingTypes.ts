export type BookingStatus = "CONFIRMED" | "FAILED";

export type SelectedItinerary = {
  itineraryId: string;
  /**
   * UI-specific summary shape. We keep it as an object to avoid
   * coupling this story to a specific flight-results payload.
   */
  summary: Record<string, unknown>;
  totalPrice: number;
  currency: string;
};

export type Passenger = {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
};

export type BookingDraft = {
  idempotencyKey: string;
};

export type BookingResult = {
  bookingId: string;
  status: BookingStatus;
  currency: string;
  total: number;
  itinerarySummary: Record<string, unknown>;
  passengers: Array<{ fullName: string }>;
};

export type BookingSession = {
  selectedItinerary: SelectedItinerary | null;
  passengers: Passenger[];
  bookingDraft: BookingDraft | null;
  bookingResult?: BookingResult;
  lastError?: { code: string; message: string };
};

export type BookingCreateRequest = {
  itineraryId: string;
  passengers: Passenger[];
  pricing: { currency: string; total: number };
};

export type BookingCreateResponse = BookingResult;
