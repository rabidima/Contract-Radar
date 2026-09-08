-- All-time "top prime awardees" per watched NAICS code, sourced from
-- USASpending.gov's award history rather than SAM.gov (whose opportunity
-- search only covers roughly the trailing year, and only surfaces awards
-- that happen to attach to a notice we've re-synced). Refreshed by the
-- daily cron; a full replace per NAICS code each run, not an incremental
-- upsert, since "top 25 all time" can reorder or drop entries.
create table if not exists prime_awardees (
  naics text not null,
  recipient_key text not null,
  name text not null,
  uei text,
  recipient_id text,
  amount numeric not null,
  updated_at timestamptz not null default now(),
  primary key (naics, recipient_key)
);
