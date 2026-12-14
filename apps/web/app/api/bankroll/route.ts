import { BankrollInputSchema } from '@blueline/contracts';
import { saveBankroll } from '@blueline/db/queries/bankroll';
import { authed, json, parseBody } from '../../../lib/api';

export const dynamic = 'force-dynamic';

/** Set the deposit for one currency; answers the recomputed bank. */
export const PUT = authed(async ({ db, userId }, req: Request) => {
  const parsed = await parseBody(req, BankrollInputSchema);
  if ('res' in parsed) return parsed.res;
  return json(await saveBankroll(db, userId, parsed.data));
});
