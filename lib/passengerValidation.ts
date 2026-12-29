import type { Passenger } from "@/lib/bookingTypes";

export type PassengerErrors = Partial<Record<keyof Passenger, string>>;

function trim(v: string) {
  return v.trim();
}

function isValidEmail(v: string) {
  // Intentionally simple for MVP use; avoids over-strict regex
  return /^[\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
}

function isValidPhone(v: string) {
  const digits = v.replace(/[^0-9]/g, "");
  return digits.length >= 7;
 }

export function normalizePassenger(p: Passenger): Passenger {
  return {
    firstName: trim(p.firstName),
    lastName: trim(p.lastName),
    email: trim(p.email).toLowerCase(),
    phone: trim(p.phone),
  };
}

export function validatePassenger(p: Passenger){
  const norm = normalizePassenger(p);
  const errors: PassengerErrors = {};

  if (!norm.firstName) errors.firstName = "First name is required.";
  if (!norm.lastName) errors.lastName = "Last name is required.";
  if (!norm.email) errors.email = "Email is required.";
  else if (!isValidEmail(norm.email)) errors.email = "Enter a valid email address.";
  if (!norm.phone) errors.phone = "Phone is required.";
  else if (!isValidPhone(norm.phone)) errors.phone = "Enter a valid phone number.";

  const isValid = Object.keys(errors).length === 0;
  return { value: norm, errors, isValid };
}

