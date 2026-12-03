import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { Db } from '../db/db.service';
import { toMediaView } from '../media/media.service';

const MAX_ACTIVE = 30;
const MAX_VIDEO_MS = 61_000;
const LIVE = `s.deleted_at is null and s.expires_at > now()`;
// Anyone either side of a block never sees the other's stories.
const unblocked = (a: string, b: string) => `not exists (select 1 from blocks bl where (bl.blocker_id = ${a} and bl.blocked_id = ${b}) or (bl.blocker_id = ${b} and bl.blocked_id = ${a}))`;

const view = (r: any, own: boolean) => ({
  id: r.id, kind: r.kind, url: r.url, thumbUrl: r.thumb_url, width: r.width, height: r.height, durationMs: r.duration_ms,
  caption: r.caption, createdAt: r.created_at, expiresAt: r.expires_at, seen: own ? true : !!r.seen, ...(own ? { viewCount: r.view_count } : {}),
});

@Injectable()
export class StoriesService {
  constructor(private db: Db) {}

  async create(userId: string, input: { mediaId: string; caption?: string }) {
    const u = await this.db.one(`select banned_at from users where id = $1 and deleted_at is null`, [userId]);
    if (!u || u.banned_at) throw new ForbiddenException('This account cannot do that');
    const m = await this.db.one<any>(`select * from media_assets where id = $1 and owner_id = $2`, [input.mediaId, userId]);
    if (!m || m.kind === 'audio' as string) throw new BadRequestException('Choose a photo or a video');
    if (m.status !== 'ready') throw new BadRequestException('Your file is still processing. Try again in a moment.');
    if (m.kind === 'video' && m.duration_ms && m.duration_ms > MAX_VIDEO_MS) throw new BadRequestException('Story videos can be up to 60 seconds');
    const n = await this.db.one<any>(`select count(*)::int as n from stories s where s.author_id = $1 and ${LIVE}`, [userId]);
    if (n!.n >= MAX_ACTIVE) throw new BadRequestException('You have reached the limit of 30 stories in 24 hours');
    const row = await this.db.one<any>(
      `insert into stories (author_id, media_id, caption) values ($1, $2, $3) returning id`, [userId, input.mediaId, (input.caption ?? '').trim()]);
    return this.one(userId, row!.id);
  }

  private async one(viewer: string, id: string) {
    const r = await this.db.one<any>(
      `select s.*, m.kind, m.url, m.thumb_url, m.width, m.height, m.duration_ms from stories s join media_assets m on m.id = s.media_id where s.id = $1`, [id]);
    return view(r, r.author_id === viewer);
  }

  /** The row of circles at the top: you first, then people you follow who have a live story, unseen ones first. */
  async feed(viewer: string) {
    const rows = await this.db.query<any>(
      `select u.id, u.username, u.display_name, u.avatar_url, u.verified_at, count(*)::int as n, max(s.created_at) as latest,
              count(*) filter (where not exists (select 1 from story_views v where v.story_id = s.id and v.viewer_id = $1))::int as unseen
         from stories s join users u on u.id = s.author_id
        where ${LIVE} and u.deleted_at is null and u.banned_at is null
          and (u.id = $1 or exists (select 1 from follows f where f.follower_id = $1 and f.followee_id = u.id))
          and ${unblocked('$1::uuid', 'u.id')}
        group by u.id order by (u.id = $1) desc, (count(*) filter (where not exists (select 1 from story_views v where v.story_id = s.id and v.viewer_id = $1)) > 0) desc, max(s.created_at) desc limit 60`, [viewer]);
    return { items: rows.map((r) => ({ user: { id: r.id, username: r.username, displayName: r.display_name, avatarUrl: r.avatar_url, verified: !!r.verified_at }, count: r.n, unseen: r.unseen, latestAt: r.latest, own: r.id === viewer })) };
  }

  async ofUser(viewer: string, username: string) {
    const u = await this.db.one<any>(`select id, username, display_name, avatar_url, verified_at from users where lower(username) = lower($1) and deleted_at is null and banned_at is null`, [username]);
    if (!u) throw new NotFoundException('User not found');
    if (u.id !== viewer && (await this.db.one(`select 1 where not (${unblocked('$1::uuid', '$2::uuid')})`, [viewer, u.id]))) throw new NotFoundException('User not found');
    const rows = await this.db.query<any>(
      `select s.*, m.kind, m.url, m.thumb_url, m.width, m.height, m.duration_ms,
              exists(select 1 from story_views v where v.story_id = s.id and v.viewer_id = $2) as seen
         from stories s join media_assets m on m.id = s.media_id where s.author_id = $1 and ${LIVE} order by s.created_at asc`, [u.id, viewer]);
    const own = u.id === viewer;
    return { user: { id: u.id, username: u.username, displayName: u.display_name, avatarUrl: u.avatar_url, verified: !!u.verified_at }, own, items: rows.map((r) => view(r, own)) };
  }

  async markViewed(viewer: string, id: string) {
    const s = await this.db.one<any>(`select s.author_id from stories s where s.id = $1 and ${LIVE}`, [id]);
    if (!s) throw new NotFoundException('This story is no longer available');
    if (s.author_id === viewer) return { ok: true };
    const ins = await this.db.one(`insert into story_views (story_id, viewer_id) values ($1, $2) on conflict do nothing returning 1 as x`, [id, viewer]);
    if (ins) await this.db.query(`update stories set view_count = view_count + 1 where id = $1`, [id]);
    return { ok: true };
  }

  async viewers(author: string, id: string) {
    const s = await this.db.one(`select 1 from stories where id = $1 and author_id = $2 and deleted_at is null`, [id, author]);
    if (!s) throw new NotFoundException('Story not found');
    const rows = await this.db.query<any>(
      `select u.id, u.username, u.display_name, u.avatar_url, v.viewed_at from story_views v join users u on u.id = v.viewer_id
        where v.story_id = $1 and u.deleted_at is null order by v.viewed_at desc limit 100`, [id]);
    return { items: rows.map((r) => ({ id: r.id, username: r.username, displayName: r.display_name, avatarUrl: r.avatar_url, viewedAt: r.viewed_at })) };
  }

  async remove(author: string, id: string) {
    const r = await this.db.one(`update stories set deleted_at = now() where id = $1 and author_id = $2 and deleted_at is null returning 1 as x`, [id, author]);
    if (!r) throw new NotFoundException('Story not found');
    return { ok: true };
  }

  /** How many live stories a person has, and whether the viewer has unseen ones. Used on profiles. */
  async badge(viewer: string | undefined, author: string) {
    const r = await this.db.one<any>(
      `select count(*)::int as n, count(*) filter (where $1::uuid is not null and not exists (select 1 from story_views v where v.story_id = s.id and v.viewer_id = $1))::int as unseen
         from stories s where s.author_id = $2 and ${LIVE}`, [viewer ?? null, author]);
    return r && r.n > 0 ? { count: r.n, unseen: viewer === author ? 0 : r.unseen } : null;
  }
}
