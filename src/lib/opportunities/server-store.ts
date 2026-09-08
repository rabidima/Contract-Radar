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
  recipient_id: string | null;
  naics_codes: string[];
  total_amount: string;
};

/** Top 10 prime awardees, all time, across our watched NAICS codes —
 * sourced from the `prime_awardees` cache (refreshed daily from
 * USASpending.gov's award history by `performSync`), not from our own
 * ~1-year SAM.gov opportunity sync. Grouped by UEI when known (stable
 * across "Inc" vs "Inc." formatting), falling back to the normalized name
 * otherwise. */
export const fetchTopAwardees = createServerFn({ method: "GET" }).handler(
  async (): Promise<TopAwardee[]> => {
    const rows = await query<TopAwardeeRow>(`
      select
        coalesce(uei, upper(trim(name))) as key,
        (array_agg(name order by amount desc))[1] as name,
        (array_agg(uei order by amount desc))[1] as uei,
        (array_agg(recipient_id order by amount desc))[1] as recipient_id,
        array_agg(distinct naics) as naics_codes,
        sum(amount) as total_amount
      from prime_awardees
      group by key
      order by total_amount desc
      limit 100
    `);
    return rows.map((r) => ({
      key: r.key,
      name: r.name,
      uei: r.uei,
      naicsCodes: r.naics_codes ?? [],
      totalAwarded: Number(r.total_amount),
      profileUrl: r.recipient_id ? `https://www.usaspending.gov/recipient/${r.recipient_id}/latest` : null,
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
