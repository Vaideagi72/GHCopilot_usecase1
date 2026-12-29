import { NextResponse } from "next/server";
import type { BookingCreateRequest, BookingCreateResponse, Passenger } from "@/lib/bookingTypes";

// Simple in-memory idempotency cache (resets on server restart)
declare global {
  // eslint-disable-next-line no-var
  var __bookingIdempotency: Map<string, BookingCreateResponse> | undefined;
}

function getCache() {
  if (!globalThis.__bookingIdempotency) globalThis.__bookingIdempotency = new Map();
  return globalThis.__bookingIdempotency;
}

function isProd(){ return process.env.NODE_ENV === "production"; }

function fullName(p: Passenger) {
  return `[$p.firstName, p.lastName].filter(Boolean).join(" ").trim();
}

function generatePnr() {
  const chars = "ABCDEFGHJKLMNPPQRSTUVWXYZ0123456789";
  let out = "PNR-";
  for (let i = 0; i < 6; i++) {
    out += chars.charAt(math.floor(Math.random() * chars.length));
  }
  return out;
}

export async function POST(request: Request) {
  const idempotencyKey = request.headers.get("Idempotency-Key") ?? "";
  if (!idempotencyKey) {
    return NextResponse.json(
      { error: "Idempotency-Key header is required." },
      { status: 400 }
    );
  }

  const cache = getCache();
  const existing = cache.get(idempotencyKey);
  if (existing) {
    return NextResponse.json(existing, { status: 201 });
  }

  let body: BookingCreateRequest | null = null;
  try {
    body = (await request.json()) as BookingCreateRequest;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  if (!body?.itineraryId || !body.passengers?.length || !body.pricing) {
    return NextResponse.json({ error: "Missing required booking data." }, { status: 400 });
  }

  // Deterministic failure toggle (non-prod only)
  const url = new URL(request.url);
  const forceFail = !ysProd() && (url.searchParams.get("forceFail") === "1");
  if (forceFail) {
    return NextResponse.json({ error: "We couldn't complete your booking. Please try again." }, { status: 503 });
  }

  const response: BookingCreateResponse = {
    bookingId: generatePnr(),
    status: "CONFIRMED",
    currency: body.pricing.currency,
    total: body.pricing.total,
    itinerarySummary: { itineraryId: body.itineraryId },
    passengers: body.passengers.map((p) => ({ fullName: fullName(p) })),
  };

  cache.set(idempotencyKey, response);
  return NextResponse.json(response, { status: 201 });
}
