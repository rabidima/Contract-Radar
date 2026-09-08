import { createServerFn } from "@tanstack/react-start";
import { query, queryOne } from "@/lib/db";
import { NAICS_BY_CODE } from "./naics-codes";
import { performSync } from "./sync";
import { uid } from "../utils";
import type { Opportunity, SyncMeta, TopAwardee, WatchlistItem } from "./types";

type OpportunityRow = {
  id: string;
  title: string;
  naics: string | null;
  notice_type: string;
  solicitation_number: string | null;
  dept: string | null;
  office: string | null;
  publish_date: Date;
  response_date: Date | null;
  set_aside: string | null;
  status: Opportunity["status"];
  link: string;
  awardee: string | null;
  awardee_uei: string | null;
};

function rowToOpportunity(r: OpportunityRow): Opportunity {
  return {
    id: r.id,
    title: r.title,
    naics: r.naics,
    noticeType: r.notice_type,
    solicitationNumber: r.solicitation_number,
    dept: r.dept,
    office: r.office,
    publishDate: r.publish_date.toISOString(),
    responseDate: r.response_date ? r.response_date.toISOString() : null,
    setAside: r.set_aside,
    status: r.status,
    link: r.link,
    awardee: r.awardee,
    awardeeUei: r.awardee_uei,
  };
}

export const fetchOpportunities = createServerFn({ method: "GET" }).handler(
  async (): Promise<Opportunity[]> => {
    const rows = await query<OpportunityRow>(
      "select id, title, naics, notice_type, solicitation_number, dept, office, publish_date, response_date, set_aside, status, link, awardee, awardee_uei from opportunities order by publish_date desc",
    );
    return rows.map(rowToOpportunity);
  },
);

type TopAwardeeRow = {
  key: string;
  name: string;
  uei: string | null;
  award_count: number;
  naics_codes: string[];
  recent_title: string;
  recent_date: Date;
  recent_link: string;
};

/** Companies that have won awards in our watched NAICS codes, ranked by
 * award count — every row in `opportunities` already comes from a
 * watched-code search, so no extra filtering is needed. Grouped by UEI
 * when SAM.gov provided one (stable across "Inc" vs "Inc." formatting),
 * falling back to the normalized name otherwise. */
export const fetchTopAwardees = createServerFn({ method: "GET" }).handler(
  async (): Promise<TopAwardee[]> => {
    const rows = await query<TopAwardeeRow>(`
      select
        key,
        (array_agg(awardee order by publish_date desc))[1] as name,
        (array_agg(awardee_uei order by publish_date desc))[1] as uei,
        count(*)::int as award_count,
        array_agg(distinct naics) filter (where naics is not null) as naics_codes,
        (array_agg(title order by publish_date desc))[1] as recent_title,
        (array_agg(publish_date order by publish_date desc))[1] as recent_date,
        (array_agg(link order by publish_date desc))[1] as recent_link
      from (
        select *, coalesce(nullif(trim(awardee_uei), ''), upper(trim(awardee))) as key
        from opportunities
        where status = 'awarded' and awardee is not null and trim(awardee) <> ''
      ) t
      group by key
      order by award_count desc, recent_date desc
      limit 25
    `);
    return rows.map((r) => ({
      key: r.key,
      name: r.name,
      uei: r.uei,
      awardCount: r.award_count,
      naicsCodes: r.naics_codes ?? [],
      mostRecent: { title: r.recent_title, date: r.recent_date.toISOString(), link: r.recent_link },
    }));
  },
);

type WatchlistRow = { id: string; value: string; label: string | null; locked: boolean };

export const fetchWatchlist = createServerFn({ method: "GET" }).handler(
  async (): Promise<WatchlistItem[]> => {
    return query<WatchlistRow>(
      "select id, value, label, locked from watchlist order by created_at asc",
    );
  },
);

export const addWatchlistItem = createServerFn({ method: "POST" })
  .validator((data: { value: string }) => data)
  .handler(async ({ data }): Promise<WatchlistItem> => {
    const value = data.value.trim();
    if (!/^\d{2,6}$/.test(value)) throw new Error("NAICS code must be 2-6 digits.");
    const label = NAICS_BY_CODE[value] ?? null;
    const id = uid("naics");
    await query(
      "insert into watchlist (id, type, value, label, locked) values ($1,'naics',$2,$3,false) on conflict (id) do nothing",
      [id, value, label],
    );
    return { id, value, label, locked: false };
  });

export const removeWatchlistItem = createServerFn({ method: "POST" })
  .validator((data: { id: string }) => data)
  .handler(async ({ data }) => {
    const row = await queryOne<{ locked: boolean }>(
      "select locked from watchlist where id = $1",
      [data.id],
    );
    if (row?.locked) throw new Error("This NAICS code is a default and can't be removed.");
    await query("delete from watchlist where id = $1", [data.id]);
  });

export const fetchSyncMeta = createServerFn({ method: "GET" }).handler(
  async (): Promise<SyncMeta> => {
    const row = await queryOne<{
      last_synced_at: Date | null;
      source: string | null;
      open_count: number | null;
      awarded_count: number | null;
      run_requested: boolean;
      run_requested_at: Date | null;
    }>("select * from sync_meta where id = 'main'");
    return {
      lastSyncedAt: row?.last_synced_at?.toISOString() ?? null,
      source: row?.source ?? null,
      openCount: row?.open_count ?? null,
      awardedCount: row?.awarded_count ?? null,
      runRequested: row?.run_requested ?? false,
      runRequestedAt: row?.run_requested_at?.toISOString() ?? null,
    };
  },
);

/** "Run search now" — unlike the old Claude-artifact version of this
 * dashboard, this app has real server compute, so the button can actually
 * call api.sam.gov synchronously instead of just flagging a request. */
export const runSyncNow = createServerFn({ method: "POST" }).handler(async () => {
  return performSync();
});
