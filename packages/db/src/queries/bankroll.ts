import { round2, type BankrollDTO, type BankrollInput } from '@blueline/contracts';
import { and, bankrolls, bets, eq, sql, type Db } from '../index';

// The bank for one currency: what was deposited (set by the owner), plus every settled bet's
// profit, minus stakes still pending (a book takes the stake when the bet is placed).
// Totals ignore the Bets page filters: the bank is always all-time.

export async function getBankroll(db: Db, userId: string, currency: string): Promise<BankrollDTO> {
  const [[row], [totals]] = await Promise.all([
    db
      .select({ deposit: bankrolls.deposit })
      .from(bankrolls)
      .where(and(eq(bankrolls.userId, userId), eq(bankrolls.currency, currency))),
    db
      .select({
        net: sql<string>`coalesce(sum(${bets.payout} - ${bets.stake}) filter (where ${bets.result} <> 'pending'), 0)`,
        pendingStake: sql<string>`coalesce(sum(${bets.stake}) filter (where ${bets.result} = 'pending'), 0)`,
      })
      .from(bets)
      .where(and(eq(bets.userId, userId), eq(bets.currency, currency))),
  ]);
  const deposit = row ? Number(row.deposit) : null;
  const net = round2(Number(totals?.net ?? 0));
  const pendingStake = round2(Number(totals?.pendingStake ?? 0));
  return {
    currency,
    deposit,
    net,
    pendingStake,
    bank: deposit === null ? null : round2(deposit + net - pendingStake),
  };
}

export async function saveBankroll(
  db: Db,
  userId: string,
  input: BankrollInput,
): Promise<BankrollDTO> {
  const values = { deposit: input.deposit.toFixed(2), updatedAt: new Date() };
  await db
    .insert(bankrolls)
    .values({ userId, currency: input.currency, ...values })
    .onConflictDoUpdate({ target: [bankrolls.userId, bankrolls.currency], set: values });
  return getBankroll(db, userId, input.currency);
}
