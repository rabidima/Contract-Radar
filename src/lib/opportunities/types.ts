export type OpportunityStatus = "open" | "awarded";

export interface Opportunity {
  id: string;
  title: string;
  naics: string | null;
  noticeType: string;
  solicitationNumber: string | null;
  dept: string | null;
  office: string | null;
  publishDate: string;
  responseDate: string | null;
  setAside: string | null;
  status: OpportunityStatus;
  link: string;
  awardee: string | null;
  /** SAM.gov's Unique Entity ID for the awardee — stable across name
   * formatting variations ("Inc" vs "Inc."), so aggregation by company
   * prefers this when present. Only ever set on awarded notices, and even
   * then not always populated by SAM.gov. */
  awardeeUei: string | null;
}

export interface TopAwardee {
  /** The UEI when at least one of the group's records has one, else the
   * normalized name — either way, stable per group. */
  key: string;
  name: string;
  uei: string | null;
  awardCount: number;
  naicsCodes: string[];
  mostRecent: { title: string; date: string; link: string };
}

export interface WatchlistItem {
  id: string;
  value: string;
  label: string | null;
  /** Default NAICS codes can't be removed from the watchlist. */
  locked: boolean;
}

export interface SyncMeta {
  lastSyncedAt: string | null;
  source: string | null;
  openCount: number | null;
  awardedCount: number | null;
  runRequested: boolean;
  runRequestedAt: string | null;
}
