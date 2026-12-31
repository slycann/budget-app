-- "Gift" and "Travel" checkboxes: labels for finding and sorting expenses. An entry can have both,
-- still counts against the budget, and keeps its own category.
--
-- Backward-compatible: both default to false, so app versions that don't know about them keep
-- working. Table grants and row-level security already cover new columns.
alter table public.entries
  add column is_gift   boolean not null default false,
  add column is_travel boolean not null default false;
