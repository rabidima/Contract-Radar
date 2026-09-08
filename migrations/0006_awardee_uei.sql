-- SAM.gov's Unique Entity ID for the awardee, when the award record has
-- one — a stable identifier for aggregating "top prime awardees" that
-- doesn't depend on exact name-string matching.
alter table opportunities add column if not exists awardee_uei text;
