-- Campos complementares do relatório de visita técnica e fotos da OS.
alter table public.work_orders
  add column if not exists call_date date,
  add column if not exists attended_at date,
  add column if not exists situation_found text,
  add column if not exists services_executed text,
  add column if not exists payment_method text,
  add column if not exists service_started_time time,
  add column if not exists service_finished_time time,
  add column if not exists customer_contact text;

create table if not exists public.work_order_photos (
  id uuid primary key default gen_random_uuid(),
  work_order_id uuid not null references public.work_orders(id) on delete cascade,
  storage_path text not null,
  category text not null default 'registro' check (category in ('antes','depois','registro')),
  caption text,
  created_at timestamptz not null default now()
);
create index if not exists idx_work_order_photos_order on public.work_order_photos(work_order_id);
alter table public.work_order_photos enable row level security;
drop policy if exists work_order_photos_staff_all on public.work_order_photos;
create policy work_order_photos_staff_all on public.work_order_photos
 for all to authenticated using ((select private.is_staff()))
 with check ((select private.is_staff()));
grant select,insert,update,delete on public.work_order_photos to authenticated;

insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types)
values ('work-order-photos','work-order-photos',true,10485760,array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set public=true,file_size_limit=10485760,allowed_mime_types=array['image/jpeg','image/png','image/webp'];

drop policy if exists work_order_photos_storage_staff_select on storage.objects;
drop policy if exists work_order_photos_storage_staff_insert on storage.objects;
drop policy if exists work_order_photos_storage_staff_delete on storage.objects;
create policy work_order_photos_storage_staff_select on storage.objects
 for select to authenticated using (bucket_id='work-order-photos' and (select private.is_staff()));
create policy work_order_photos_storage_staff_insert on storage.objects
 for insert to authenticated with check (bucket_id='work-order-photos' and (select private.is_staff()));
create policy work_order_photos_storage_staff_delete on storage.objects
 for delete to authenticated using (bucket_id='work-order-photos' and (select private.is_staff()));
