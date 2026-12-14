// The credit unit stored numbers are in (owner, 2026-12-14, business case 8U3dfxrJwiqvVcrqBAdVUY).
// Unit 1 priced a whole Medium product at 8 credits; unit 2 prices it at 100 and every pack, plan
// and setting moved with it, ×12.5. A ledger or a setting saved in unit 1 is read once at ×12.5,
// so nobody's credits are worth less than before. Amounts in dollars never move.
//
// Pure, no imports.

/** The unit every price, pack, plan and setting is in now. */
export const CREDIT_UNIT = 2;

/** Unit 1 → unit 2: 8 credits then = 100 credits now. */
export const UNIT_SCALE = 12.5;

/** A unit-1 amount in unit 2, rounded the same way either sign, so a charge and its refund still cancel. */
export function toCurrentUnit(n: number): number {
  return Math.sign(n) * Math.round(Math.abs(n) * UNIT_SCALE);
}
