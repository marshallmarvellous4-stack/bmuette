import { Injectable, Logger } from '@nestjs/common';
import { Db } from '../db/db.service';
import { Notifications } from '../notifications/notifications.service';

type Raise = { kind: string; severity: 'medium' | 'high'; subjectId: string; otherId?: string | null; coins: number; detail: string };

/**
 * Watches coin purchases and gifts for the patterns used to turn stolen cards or fake accounts into real money:
 * new accounts spending a lot, one person pouring coins into one creator, brand-new creators receiving a windfall,
 * and two accounts gifting each other in circles. It never blocks a gift. It raises an alert for staff, and for the
 * serious ones it pauses the creator's payouts until someone has looked.
 */
@Injectable()
export class FraudService {
  private log = new Logger('Fraud');
  constructor(private db: Db, private notes: Notifications) {}

  /** Called after a gift was sent. Never throws: a failed check must not break a gift. */
  async afterGift(senderId: string, recipientId: string): Promise<void> {
    try {
      const [s] = await this.db.query<any>(
        `select (select count(*) from users where id = $1 and created_at > now() - interval '48 hours')::int as sender_new,
                (select count(*) from users where id = $2 and created_at > now() - interval '7 days')::int as recipient_new,
                coalesce((select sum(coins) from gift_sends where sender_id = $1 and created_at > now() - interval '24 hours'), 0)::int as sender_day,
                coalesce((select sum(coins) from gift_sends where sender_id = $1 and recipient_id = $2 and created_at > now() - interval '24 hours'), 0)::int as pair_day,
                coalesce((select sum(coins) from gift_sends where recipient_id = $2 and created_at > now() - interval '24 hours'), 0)::int as recipient_day,
                coalesce((select sum(coins) from gift_sends where sender_id = $2 and recipient_id = $1 and created_at > now() - interval '30 days'), 0)::int as back,
                coalesce((select sum(coins) from gift_sends where sender_id = $1 and recipient_id = $2 and created_at > now() - interval '30 days'), 0)::int as forth`, [senderId, recipientId]);

      if (s.sender_new && s.sender_day >= 500) {
        await this.raise({ kind: 'new_account_spending', severity: s.sender_day >= 2000 ? 'high' : 'medium', subjectId: senderId, otherId: recipientId, coins: s.sender_day,
          detail: `An account under 48 hours old has gifted ${s.sender_day} coins in the last day.` });
      }
      if (s.pair_day >= 1000 && s.pair_day >= 0.8 * s.sender_day) {
        await this.raise({ kind: 'concentrated_gifting', severity: s.pair_day >= 5000 ? 'high' : 'medium', subjectId: recipientId, otherId: senderId, coins: s.pair_day,
          detail: `One account sent ${s.pair_day} coins to this creator in the last day, nearly all of what it gifted.` });
      }
      if (s.recipient_new && s.recipient_day >= 2000) {
        await this.raise({ kind: 'new_creator_windfall', severity: s.recipient_day >= 10000 ? 'high' : 'medium', subjectId: recipientId, otherId: senderId, coins: s.recipient_day,
          detail: `An account under 7 days old has received ${s.recipient_day} coins in the last day.` });
      }
      if (s.back >= 100 && s.forth >= 100) {
        await this.raise({ kind: 'circular_gifting', severity: 'high', subjectId: recipientId, otherId: senderId, coins: s.forth + s.back,
          detail: `These two accounts gift each other: ${s.forth} coins one way and ${s.back} the other in the last 30 days.` });
      }
    } catch (e: any) {
      this.log.warn(`gift check failed: ${e.message}`);
    }
  }

  /** Called after a coin purchase was paid. */
  async afterPurchase(userId: string): Promise<void> {
    try {
      const [p] = await this.db.query<any>(
        `select (select count(*) from users where id = $1 and created_at > now() - interval '48 hours')::int as is_new,
                count(*) filter (where paid_at > now() - interval '24 hours')::int as buys_day,
                coalesce(sum(coins) filter (where paid_at > now() - interval '24 hours'), 0)::int as coins_day
           from coin_purchases where user_id = $1 and status = 'paid'`, [userId]);
      if (p.is_new && (p.buys_day >= 3 || p.coins_day >= 5000)) {
        await this.raise({ kind: 'new_account_purchases', severity: p.coins_day >= 5000 ? 'high' : 'medium', subjectId: userId, coins: p.coins_day,
          detail: `An account under 48 hours old bought coins ${p.buys_day} times (${p.coins_day} coins) in the last day.` });
      }
    } catch (e: any) {
      this.log.warn(`purchase check failed: ${e.message}`);
    }
  }

  private async raise(r: Raise) {
    const hold = r.severity === 'high';
    const [row] = await this.db.query<any>(
      `insert into fraud_flags (kind, severity, subject_id, other_id, coins, detail, auto_hold)
       values ($1,$2,$3,$4,$5,$6,$7)
       on conflict (kind, subject_id) where status = 'open'
       do update set coins = greatest(fraud_flags.coins, excluded.coins), detail = excluded.detail, updated_at = now(),
                     severity = case when excluded.severity = 'high' then 'high' else fraud_flags.severity end,
                     auto_hold = fraud_flags.auto_hold or excluded.auto_hold
       returning id, (xmax = 0) as created`, [r.kind, r.severity, r.subjectId, r.otherId ?? null, r.coins, r.detail, hold]);
    if (hold) {
      // Pause payouts for the account the money would flow to, until staff clear it. Gift earnings stay in the ledger.
      const payee = r.kind === 'new_account_spending' || r.kind === 'new_account_purchases' ? null : r.subjectId;
      if (payee) await this.db.query(`update users set payout_hold_reason = coalesce(payout_hold_reason, 'Under review') where id = $1`, [payee]);
    }
    if (row.created) {
      this.log.warn(`Fraud alert (${r.severity}) ${r.kind}: ${r.detail}`);
      if (hold) {
        const admins = await this.db.query<{ id: string }>(`select id from users where is_admin and deleted_at is null limit 20`);
        for (const a of admins) await this.notes.notify({ userId: a.id, type: 'system', title: 'Gift fraud alert', body: r.detail });
      }
    }
  }

  // ---------- staff review ----------
  async list(status: string | undefined) {
    const rows = await this.db.query<any>(
      `select f.*, s.username as subject_username, s.display_name as subject_name, s.created_at as subject_since, s.payout_hold_reason,
              o.username as other_username
         from fraud_flags f join users s on s.id = f.subject_id left join users o on o.id = f.other_id
        where ($1::text is null or f.status = $1) order by (f.status = 'open') desc, (f.severity = 'high') desc, f.updated_at desc limit 100`, [status ?? null]);
    return { items: rows.map((r) => ({
      id: Number(r.id), kind: r.kind, severity: r.severity, status: r.status, coins: r.coins, detail: r.detail, note: r.note,
      subject: { id: r.subject_id, username: r.subject_username, displayName: r.subject_name, since: r.subject_since, payoutsPaused: !!r.payout_hold_reason },
      other: r.other_id ? { id: r.other_id, username: r.other_username } : null, createdAt: r.created_at, updatedAt: r.updated_at,
    })) };
  }

  /** dismiss = false alarm (payouts resume if nothing else is open); confirm = it was fraud (payouts stay paused). */
  async resolve(adminId: string, id: number, decision: 'dismiss' | 'confirm', note?: string) {
    return this.db.tx(async (tx) => {
      const [f] = await tx.query<any>(`select * from fraud_flags where id = $1 and status = 'open' for update`, [id]);
      if (!f) return null;
      await tx.query(`update fraud_flags set status = $2, resolved_at = now(), resolved_by = $3, note = $4 where id = $1`,
        [id, decision === 'dismiss' ? 'dismissed' : 'confirmed', adminId, note?.slice(0, 500) ?? null]);
      if (decision === 'dismiss') {
        const [{ n }] = await tx.query<any>(`select count(*)::int as n from fraud_flags where subject_id = $1 and status in ('open','confirmed') and auto_hold`, [f.subject_id]);
        if (!n) await tx.query(`update users set payout_hold_reason = null where id = $1 and payout_hold_reason = 'Under review'`, [f.subject_id]);
      } else {
        await tx.query(`update users set payout_hold_reason = 'Under review' where id = $1`, [f.subject_id]);
      }
      await tx.query(`insert into admin_actions (admin_id, action, target_type, target_id, note) values ($1,$2,'user',$3,$4)`,
        [adminId, `fraud:${decision}`, f.subject_id, `${f.kind}: ${note ?? ''}`.slice(0, 500)]);
      return { id, status: decision === 'dismiss' ? 'dismissed' : 'confirmed' };
    });
  }

  async openCount() {
    const r = await this.db.one<{ n: number; h: number }>(`select count(*)::int as n, count(*) filter (where severity = 'high')::int as h from fraud_flags where status = 'open'`);
    return { open: r?.n ?? 0, high: r?.h ?? 0 };
  }
}
