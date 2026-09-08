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
  naicsCodes: string[];
  /** Total federal contract dollars awarded to this recipient, all time,
   * across our watched NAICS codes (source: USASpending.gov award history —
   * not limited to SAM.gov's ~1-year opportunity search window). */
  totalAwarded: number;
  /** Link to the recipient's USASpending.gov profile, when known. */
  profileUrl: string | null;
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
