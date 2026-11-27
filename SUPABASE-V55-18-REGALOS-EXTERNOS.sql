begin;
alter table public.regalos_v54 add column if not exists no_invitado boolean not null default false;
notify pgrst, 'reload schema';
commit;
