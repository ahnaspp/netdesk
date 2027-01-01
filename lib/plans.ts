// Plan rules shared by the sample data and Supabase versions.

/** What the plan form sends. The price is typed, so it arrives as text. */
export type PlanInput = { name: string; cost: string; isActive: boolean };

/** Checks a plan and returns its price in ₹. */
export function checkPlan(input: PlanInput): number {
  if (!input.name.trim()) throw new Error("Enter the plan name.");
  const text = input.cost.replace(/[₹,\s]/g, "");
  if (!text) throw new Error("Enter the price.");
  const cost = Number(text);
  if (!Number.isFinite(cost)) throw new Error("Check the price.");
  if (cost < 0) throw new Error("The price can't be negative.");
  return Math.round(cost * 100) / 100;
}
