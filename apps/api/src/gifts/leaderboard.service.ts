import { Injectable, NotFoundException } from '@nestjs/common';
import { Cache } from '../cache/cache.service';
import { Db } from '../db/db.service';

export type Board = 'gifters' | 'creators';
export type Period = 'week' | 'month' | 'all';
const TZ = 'Africa/Lagos';
const TOP = 20;

// People whose gifting is under a high fraud alert are left off every board, so the boards cannot be bought with circular gifts.
const clean = (col: string) => `not exists (select 1 from fraud_flags f where f.severity = 'high' and f.status in ('open','confirmed') and (f.subject_id = ${col} or f.other_id = ${col}))`;
const person = (r: any) => ({ id: r.uid, username: r.username, displayName: r.display_name, avatarUrl: r.avatar_url, verified: !!r.verified_at });

@Injectable()
export class LeaderboardService {
  constructor(private db: Db, private cache: Cache) {}

  /** Start of this week (Monday) or month in Lagos time, or null for all time. */
  private since(period: Period): string | null {
    if (period === 'all') return null;
    return `date_trunc('${period}', now() at time zone '${TZ}') at time zone '${TZ}'`;
  }

  private ranked(board: Board, period: Period) {
    const col = board === 'gifters' ? 's.sender_id' : 's.recipient_id';
    const since = this.since(period);
    return `
      with agg as (
        select ${col} as uid, sum(s.coins)::int as coins from gift_sends s
         where ${since ? `s.created_at >= ${since}` : 'true'} group by 1
      ), ranked as (
        select a.uid, a.coins, rank() over (order by a.coins desc) as rk, u.username, u.display_name, u.avatar_url, u.verified_at
          from agg a join users u on u.id = a.uid
         where u.deleted_at is null and u.banned_at is null ${board === 'gifters' ? 'and not u.hide_gift_rank' : ''} and ${clean('a.uid')}
      )`;
  }

  async gifts(board: Board, period: Period, me: string | undefined) {
    const top = await this.cache.remember(`lb:${board}:${period}`, 30, async () => {
      const rows = await this.db.query<any>(`${this.ranked(board, period)} select * from ranked order by rk, uid limit ${TOP}`);
      return rows.map((r) => ({ rank: Number(r.rk), user: person(r), coins: r.coins }));
    });
    let mine: { rank: number | null; coins: number; hidden?: boolean } | null = null;
    if (me) {
      const r = await this.db.one<any>(`${this.ranked(board, period)} select rk, coins from ranked where uid = $1`, [me]);
      if (r) mine = { rank: Number(r.rk), coins: r.coins };
      else {
        const col = board === 'gifters' ? 'sender_id' : 'recipient_id';
        const since = this.since(period);
        const t = await this.db.one<any>(`select coalesce(sum(coins),0)::int as coins from gift_sends where ${col} = $1 ${since ? `and created_at >= ${since}` : ''}`, [me]);
        const hidden = board === 'gifters' && !!(await this.db.one(`select 1 from users where id = $1 and hide_gift_rank`, [me]));
        mine = { rank: null, coins: t?.coins ?? 0, ...(hidden ? { hidden: true } : {}) };
      }
    }
    return { board, period, items: top, me: mine };
  }

  // ---------------------------------------------------------------- challenges
  private shape(c: any, stats?: { entries: number; creators: number; coins: number }, joined?: boolean) {
    const now = Date.now(), start = new Date(c.starts_at).getTime(), end = new Date(c.ends_at).getTime();
    return {
      slug: c.slug, title: c.title, tag: c.tag, blurb: c.blurb, prize: c.prize, startsAt: c.starts_at, endsAt: c.ends_at,
      status: now < start ? 'upcoming' : now >= end ? 'ended' : 'live',
      daysLeft: now >= end ? 0 : Math.max(0, Math.ceil((end - now) / 86_400_000)),
      ...(stats ? { entries: stats.entries, creators: stats.creators, coins: stats.coins } : {}),
      ...(joined !== undefined ? { joined } : {}),
    };
  }

  private async stats(c: any) {
    const r = await this.db.one<any>(
      `select count(*)::int as entries, count(distinct p.author_id)::int as creators,
              coalesce((select sum(s.coins) from gift_sends s where s.post_id = any(array_agg(p.id)) and s.created_at >= $2 and s.created_at < $3), 0)::int as coins
         from posts p where p.status = 'published' and p.tags @> array[$1]::text[] and p.created_at >= $2 and p.created_at < $3`, [c.tag, c.starts_at, c.ends_at]);
    return { entries: r?.entries ?? 0, creators: r?.creators ?? 0, coins: r?.coins ?? 0 };
  }

  /** The challenge to show people: the live one, else the next one to start, else the one that ended last. */
  async current(me: string | undefined) {
    const c = await this.db.one<any>(
      `select * from challenges order by (now() >= starts_at and now() < ends_at) desc, (starts_at > now()) desc,
                case when starts_at > now() then starts_at end asc, ends_at desc limit 1`);
    if (!c) return { challenge: null };
    const joined = me ? !!(await this.db.one(`select 1 from posts where author_id = $1 and status <> 'removed' and tags @> array[$2]::text[] and created_at >= $3 and created_at < $4 limit 1`, [me, c.tag, c.starts_at, c.ends_at])) : false;
    return { challenge: this.shape(c, await this.cache.remember(`ch:${c.slug}:stats`, 30, () => this.stats(c)), joined) };
  }

  async standings(slug: string, me: string | undefined) {
    const c = await this.db.one<any>(`select * from challenges where slug = $1`, [slug]);
    if (!c) throw new NotFoundException('Challenge not found');
    const sql = `
      with entrants as (
        select p.author_id as uid, count(*)::int as entries, coalesce(sum(g.coins), 0)::int as coins
          from posts p left join lateral (select coalesce(sum(s.coins), 0) as coins from gift_sends s where s.post_id = p.id and s.created_at >= $2 and s.created_at < $3) g on true
         where p.status = 'published' and p.tags @> array[$1]::text[] and p.created_at >= $2 and p.created_at < $3 group by p.author_id
      ), ranked as (
        select e.uid, e.entries, e.coins, rank() over (order by e.coins desc, e.entries desc) as rk, u.username, u.display_name, u.avatar_url, u.verified_at
          from entrants e join users u on u.id = e.uid
         where u.deleted_at is null and u.banned_at is null and ${clean('e.uid')}
      )`;
    const items = await this.cache.remember(`ch:${slug}:top`, 30, async () =>
      (await this.db.query<any>(`${sql} select * from ranked order by rk, uid limit ${TOP}`, [c.tag, c.starts_at, c.ends_at])).map((r) => ({ rank: Number(r.rk), user: person(r), coins: r.coins, entries: r.entries })));
    const mine = me ? await this.db.one<any>(`${sql} select rk, coins, entries from ranked where uid = $4`, [c.tag, c.starts_at, c.ends_at, me]) : null;
    const joined = me ? !!(await this.db.one(`select 1 from posts where author_id = $1 and status <> 'removed' and tags @> array[$2]::text[] and created_at >= $3 and created_at < $4 limit 1`, [me, c.tag, c.starts_at, c.ends_at])) : false;
    return { challenge: this.shape(c, await this.cache.remember(`ch:${c.slug}:stats`, 30, () => this.stats(c)), joined), items, me: mine ? { rank: Number(mine.rk), coins: mine.coins, entries: mine.entries } : null };
  }
}
