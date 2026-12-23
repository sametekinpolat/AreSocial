/**
 * How long the records kept for legal requests stay (#266, #267):
 * ContentOrigin rows and ended session rows. LEGAL_RECORD_RETENTION_DAYS,
 * 730 days (2 years) by default: Law 5651 art. 5(3) has hosting providers
 * keep traffic data for 1 to 2 years. To be confirmed with legal counsel
 * (#132). Read on every expiry run, so a change applies to existing rows.
 * Records on legal hold never expire.
 */
export function legalRecordRetentionDays(env: Record<string, string | undefined> = process.env): number {
  const days = Number(env.LEGAL_RECORD_RETENTION_DAYS);
  return Number.isInteger(days) && days > 0 ? days : 730;
}
