// lib/fleet/sample-car.ts
// The sample car every new account starts with (added in
// netlify/functions/create-tenant.mjs, which keeps its own copy of this data).
// Sample cars (cars.is_sample) never show on the booking site, can't be
// booked, don't count toward the plan's vehicle limit, and are removed when
// the operator adds their first real car.

/** Cars that count as the operator's own fleet. */
export function realCars<T extends { is_sample?: boolean | null }>(cars: T[]): T[] {
  return cars.filter((c) => !c.is_sample)
}
