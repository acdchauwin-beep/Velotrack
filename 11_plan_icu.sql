-- 11_plan_icu.sql : mémorise l'identifiant de la séance envoyée à Intervals.icu
alter table planned_workouts add column if not exists icu_event_id bigint;
select column_name from information_schema.columns where table_name='planned_workouts' and column_name='icu_event_id';
