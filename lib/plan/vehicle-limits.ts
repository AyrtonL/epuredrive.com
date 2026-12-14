// How many cars each plan can hold. Free launch, complimentary accounts and the
// free trial count as Max (see getEffectivePlan).
export const PLAN_VEHICLE_LIMITS: Record<string, number> = {
  free: 5,
  pro: 25,
  max: 60,
  enterprise: Infinity,
}

export function vehicleLimit(plan: string): number {
  return PLAN_VEHICLE_LIMITS[plan] ?? PLAN_VEHICLE_LIMITS.free
}
