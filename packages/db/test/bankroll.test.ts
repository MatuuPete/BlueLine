import { BankrollInputSchema, BetInputSchema } from '@blueline/contracts';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { closeDb, users, type Db } from '../src/index';
import { getBankroll, saveBankroll } from '../src/queries/bankroll';
import { createBet } from '../src/queries/bets';
import { createTestDb } from '../src/testing';

let db: Db;

const bet = (o: Record<string, unknown>) =>
  BetInputSchema.parse({
    placedOn: '2026-12-13',
    book: 'Stake',
    description: 'x',
    odds: { decimal: 2 },
    stake: 100,
    ...o,
  });

beforeAll(async () => {
  db = await createTestDb();
  await db.insert(users).values([
    { id: 'userA', email: 'a@example.com' },
    { id: 'userB', email: 'b@example.com' },
  ]);
  // userA PHP: win +100, loss -50, pending 200 (out of the balance); one USD bet kept apart.
  await createBet(db, 'userA', bet({ result: 'win' }));
  await createBet(db, 'userA', bet({ stake: 50, result: 'loss' }));
  await createBet(db, 'userA', bet({ stake: 200, placedOn: '2026-12-14' }));
  await createBet(db, 'userA', bet({ currency: 'USD', stake: 10, result: 'loss' }));
  await createBet(db, 'userB', bet({ stake: 999, result: 'loss' }));
});

afterAll(async () => {
  await closeDb(db);
});

describe('bankroll', () => {
  it('has no bank until a deposit is set, but still reports PnL and pending', async () => {
    expect(await getBankroll(db, 'userA', 'PHP')).toEqual({
      currency: 'PHP',
      deposit: null,
      net: 50,
      pendingStake: 200,
      bank: null,
    });
  });

  it('bank = deposit + all-time settled PnL - pending stake, per currency and user', async () => {
    const saved = await saveBankroll(
      db,
      'userA',
      BankrollInputSchema.parse({ currency: 'php', deposit: 1000 }),
    );
    expect(saved).toMatchObject({ currency: 'PHP', deposit: 1000, bank: 850 });
    expect((await getBankroll(db, 'userA', 'USD')).deposit).toBeNull();
    expect((await getBankroll(db, 'userB', 'PHP')).deposit).toBeNull();
  });

  it('saving again replaces the deposit', async () => {
    await saveBankroll(db, 'userA', { currency: 'PHP', deposit: 2000.5 });
    expect(await getBankroll(db, 'userA', 'PHP')).toMatchObject({ deposit: 2000.5, bank: 1850.5 });
  });

  it('rejects a negative deposit', () => {
    expect(BankrollInputSchema.safeParse({ currency: 'PHP', deposit: -1 }).success).toBe(false);
  });
});
