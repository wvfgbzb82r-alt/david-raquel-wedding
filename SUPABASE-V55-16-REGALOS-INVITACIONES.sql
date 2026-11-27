begin;
alter table public.regalos_v54 add column if not exists invitacion_id uuid references public.invitaciones_personalizadas(id) on delete set null;
create index if not exists regalos_v54_invitacion_idx on public.regalos_v54(invitacion_id);
notify pgrst, 'reload schema';
commit;
