-- Chạy toàn bộ file này trong Supabase > SQL Editor

create table if not exists public.settings (
  id           int primary key default 1 check (id = 1),
  sex          text check (sex in ('male','female')),
  weight_kg    numeric,
  height_cm    numeric,
  age          int,
  resting_kcal int not null default 0
);

insert into public.settings (id) values (1) on conflict do nothing;

create table if not exists public.days (
  day          date primary key,
  active_kcal  int not null default 0,
  resting_kcal int not null default 0
);

create table if not exists public.meals (
  id         bigint generated always as identity primary key,
  day        date not null references public.days(day) on delete cascade,
  name       text not null default '',
  kcal       int not null check (kcal > 0),
  created_at timestamptz not null default now()
);

create index if not exists meals_day_idx on public.meals(day);

-- Bật RLS và không tạo policy: khóa công khai không đọc/ghi được.
-- Chỉ server trên Vercel (dùng secret key) mới truy cập.
alter table public.settings enable row level security;
alter table public.days     enable row level security;
alter table public.meals    enable row level security;

grant usage on schema public to service_role;
grant all on public.settings, public.days, public.meals to service_role;
