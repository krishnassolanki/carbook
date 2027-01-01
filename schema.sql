-- CarBook.club v1 schema.
-- Run this whole file once in Supabase: SQL Editor > New query > paste > Run.
-- Safe to re-run on an empty project. It creates cities, brands, models, brand groups,
-- members, quotes, and the functions the app calls.

-- ---------- Tables ----------
create table if not exists public.cities (
  id bigint generated always as identity primary key,
  name text not null unique,
  live boolean not null default false,   -- true = groups are open, false = waitlist only
  sort int not null default 0
);

create table if not exists public.brands (
  id bigint generated always as identity primary key,
  name text not null unique
);

create table if not exists public.models (
  id bigint generated always as identity primary key,
  brand_id bigint not null references public.brands(id) on delete cascade,
  name text not null,
  unique (brand_id, name)
);

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  phone text,
  name text,
  city_id bigint references public.cities(id),
  role text not null default 'buyer' check (role in ('buyer','dealer','admin')),
  dealer_name text,
  brand_id bigint references public.brands(id),   -- dealers only: the brand they sell
  approved boolean not null default false,          -- dealers only: must be approved by admin
  created_at timestamptz not null default now()
);

-- One group per city + brand. Every model of that brand joins the same group.
create table if not exists public.groups (
  id bigint generated always as identity primary key,
  city_id bigint not null references public.cities(id),
  brand_id bigint not null references public.brands(id),
  target_size int not null default 10,
  status text not null default 'open' check (status in ('open','full','quoting','deal')),
  winning_quote_id bigint,
  deal_reference text,
  created_at timestamptz not null default now(),
  unique (city_id, brand_id)
);

-- A buyer is in at most one group at a time (v1).
create table if not exists public.group_members (
  id bigint generated always as identity primary key,
  user_id uuid not null unique references public.profiles(id) on delete cascade,
  group_id bigint not null references public.groups(id) on delete cascade,
  model_id bigint not null references public.models(id),
  budget text,
  timeline text,
  payment_mode text check (payment_mode in ('Cash','Loan')),
  created_at timestamptz not null default now()
);

create table if not exists public.quotes (
  id bigint generated always as identity primary key,
  group_id bigint not null references public.groups(id) on delete cascade,
  dealer_id uuid not null references public.profiles(id) on delete cascade,
  dealer_name text not null,
  discount_amount numeric not null check (discount_amount >= 0),
  freebies text,
  delivery_days int check (delivery_days >= 0),
  status text not null default 'submitted' check (status in ('submitted','selected','rejected')),
  created_at timestamptz not null default now(),
  unique (group_id, dealer_id)
);

alter table public.groups
  drop constraint if exists groups_winning_quote_fk;
alter table public.groups
  add constraint groups_winning_quote_fk foreign key (winning_quote_id) references public.quotes(id);

-- ---------- Helper functions ----------
create or replace function public.my_role() returns text
language sql security definer set search_path = public stable as $$
  select role from public.profiles where id = auth.uid()
$$;

-- New sign-up => profile row
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, phone) values (new.id, new.phone)
  on conflict (id) do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- Public group list with buyer counts. Never exposes who the buyers are.
create or replace function public.group_stats()
returns table (group_id bigint, city_id bigint, city text, brand_id bigint, brand text,
               member_count bigint, target_size int, status text, live boolean)
language sql security definer set search_path = public stable as $$
  select g.id, g.city_id, c.name, g.brand_id, b.name,
         (select count(*) from public.group_members m where m.group_id = g.id),
         g.target_size, g.status, c.live
  from public.groups g
  join public.cities c on c.id = g.city_id
  join public.brands b on b.id = g.brand_id
$$;

-- Model mix of one group (counts only)
create or replace function public.group_mix(p_group_id bigint)
returns table (model_id bigint, model text, member_count bigint)
language sql security definer set search_path = public stable as $$
  select md.id, md.name,
         (select count(*) from public.group_members m where m.group_id = p_group_id and m.model_id = md.id)
  from public.models md
  join public.groups g on g.brand_id = md.brand_id
  where g.id = p_group_id
  order by 3 desc, 2
$$;

-- Join (and create, if needed) the group for a city + brand
create or replace function public.join_group(
  p_city_id bigint, p_brand_id bigint, p_model_id bigint,
  p_budget text, p_timeline text, p_payment text)
returns bigint
language plpgsql security definer set search_path = public as $$
declare
  v_group public.groups;
  v_count int;
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  if not exists (select 1 from public.models where id = p_model_id and brand_id = p_brand_id) then
    raise exception 'model_not_in_brand';
  end if;
  if exists (select 1 from public.group_members where user_id = auth.uid()) then
    raise exception 'already_member';
  end if;

  insert into public.groups (city_id, brand_id) values (p_city_id, p_brand_id)
  on conflict (city_id, brand_id) do nothing;
  select * into v_group from public.groups where city_id = p_city_id and brand_id = p_brand_id for update;

  select count(*) into v_count from public.group_members where group_id = v_group.id;
  if v_count >= v_group.target_size or v_group.status <> 'open' then raise exception 'group_full'; end if;

  insert into public.group_members (user_id, group_id, model_id, budget, timeline, payment_mode)
  values (auth.uid(), v_group.id, p_model_id, p_budget, p_timeline, p_payment);

  update public.profiles set city_id = p_city_id where id = auth.uid();
  if v_count + 1 >= v_group.target_size then
    update public.groups set status = 'full' where id = v_group.id;
  end if;
  return v_group.id;
end $$;

create or replace function public.leave_group() returns void
language plpgsql security definer set search_path = public as $$
declare v_group bigint;
begin
  select group_id into v_group from public.group_members where user_id = auth.uid();
  if v_group is null then return; end if;
  delete from public.group_members where user_id = auth.uid();
  update public.groups set status = 'open'
  where id = v_group and status = 'full';
end $$;

-- Admin: ask dealers for quotes once the group is full
create or replace function public.start_quoting(p_group_id bigint) returns void
language plpgsql security definer set search_path = public as $$
begin
  if public.my_role() <> 'admin' then raise exception 'admin_only'; end if;
  update public.groups set status = 'quoting' where id = p_group_id and status = 'full';
end $$;

-- Admin: choose the winning quote and create the deal reference
create or replace function public.select_quote(p_quote_id bigint) returns text
language plpgsql security definer set search_path = public as $$
declare v_q public.quotes; v_ref text;
begin
  if public.my_role() <> 'admin' then raise exception 'admin_only'; end if;
  select * into v_q from public.quotes where id = p_quote_id;
  if v_q.id is null then raise exception 'quote_not_found'; end if;
  update public.quotes set status = case when id = p_quote_id then 'selected' else 'rejected' end
  where group_id = v_q.group_id;
  select 'CB-' || upper(left(c.name, 3)) || '-' || upper(left(b.name, 3)) || '-' || lpad(g.id::text, 4, '0')
    into v_ref
  from public.groups g
  join public.cities c on c.id = g.city_id
  join public.brands b on b.id = g.brand_id
  where g.id = v_q.group_id;
  update public.groups set status = 'deal', winning_quote_id = p_quote_id, deal_reference = v_ref
  where id = v_q.group_id;
  return v_ref;
end $$;

-- Dealers may only quote on groups of their own brand, in quoting status
create or replace function public.can_quote(p_group_id bigint) returns boolean
language sql security definer set search_path = public stable as $$
  select exists (
    select 1 from public.groups g
    join public.profiles p on p.id = auth.uid()
    where g.id = p_group_id and g.status = 'quoting'
      and p.role = 'dealer' and p.approved and p.brand_id = g.brand_id and p.city_id = g.city_id)
$$;

-- ---------- Row Level Security ----------
alter table public.cities enable row level security;
alter table public.brands enable row level security;
alter table public.models enable row level security;
alter table public.profiles enable row level security;
alter table public.groups enable row level security;
alter table public.group_members enable row level security;
alter table public.quotes enable row level security;

create policy "cities read" on public.cities for select using (true);
create policy "brands read" on public.brands for select using (true);
create policy "models read" on public.models for select using (true);
create policy "cities admin" on public.cities for all using (public.my_role() = 'admin') with check (public.my_role() = 'admin');
create policy "brands admin" on public.brands for all using (public.my_role() = 'admin') with check (public.my_role() = 'admin');
create policy "models admin" on public.models for all using (public.my_role() = 'admin') with check (public.my_role() = 'admin');

create policy "profiles read own" on public.profiles for select
  using (id = auth.uid() or public.my_role() = 'admin');
create policy "profiles update own" on public.profiles for update using (id = auth.uid());
revoke update on public.profiles from authenticated;
grant update (name, city_id) on public.profiles to authenticated;

create policy "groups read" on public.groups for select using (true);

create policy "members read own" on public.group_members for select
  using (user_id = auth.uid() or public.my_role() = 'admin');

create policy "quotes dealer read" on public.quotes for select
  using (dealer_id = auth.uid() or public.my_role() = 'admin');
create policy "quotes buyer read winner" on public.quotes for select
  using (status = 'selected' and exists (
    select 1 from public.group_members m where m.group_id = quotes.group_id and m.user_id = auth.uid()));
create policy "quotes dealer insert" on public.quotes for insert
  with check (dealer_id = auth.uid() and public.can_quote(group_id));
create policy "quotes dealer update" on public.quotes for update
  using (dealer_id = auth.uid() and status = 'submitted' and public.can_quote(group_id))
  with check (dealer_id = auth.uid() and public.can_quote(group_id));

-- Function permissions
revoke all on function public.join_group(bigint,bigint,bigint,text,text,text) from public;
revoke all on function public.leave_group() from public;
revoke all on function public.start_quoting(bigint) from public;
revoke all on function public.select_quote(bigint) from public;
grant execute on function public.group_stats() to anon, authenticated;
grant execute on function public.group_mix(bigint) to anon, authenticated;
grant execute on function public.join_group(bigint,bigint,bigint,text,text,text) to authenticated;
grant execute on function public.leave_group() to authenticated;
grant execute on function public.start_quoting(bigint) to authenticated;
grant execute on function public.select_quote(bigint) to authenticated;

-- ---------- Starter data ----------
insert into public.cities (name, live, sort) values
  ('Ahmedabad', true, 1), ('Surat', false, 2), ('Vadodara', false, 3), ('Jaipur', false, 4),
  ('Jodhpur', false, 5), ('Udaipur', false, 6), ('Delhi', false, 7), ('Noida', false, 8),
  ('Gurugram', false, 9), ('Mumbai', false, 10), ('Pune', false, 11), ('Bengaluru', false, 12),
  ('Hyderabad', false, 13), ('Indore', false, 14), ('Bhopal', false, 15)
on conflict (name) do nothing;

insert into public.brands (name) values ('Mahindra'), ('Hyundai'), ('Maruti Suzuki'), ('Tata')
on conflict (name) do nothing;

insert into public.models (brand_id, name)
select b.id, m.name from public.brands b join (values
  ('Mahindra','XUV700'), ('Mahindra','XUV 3XO'), ('Mahindra','Scorpio'), ('Mahindra','Thar'),
  ('Hyundai','Creta'), ('Hyundai','Venue'), ('Hyundai','Verna'),
  ('Maruti Suzuki','Brezza'), ('Maruti Suzuki','Grand Vitara'), ('Maruti Suzuki','Fronx'),
  ('Tata','Nexon'), ('Tata','Harrier'), ('Tata','Punch')
) as m(brand, name) on m.brand = b.name
on conflict (brand_id, name) do nothing;

-- ---------- Make yourself admin, and approve a dealer (run after they have logged in once) ----------
-- update public.profiles set role = 'admin' where phone = '91XXXXXXXXXX';
-- update public.profiles set role = 'dealer', approved = true, dealer_name = 'ABC Motors',
--   brand_id = (select id from public.brands where name = 'Mahindra'),
--   city_id = (select id from public.cities where name = 'Ahmedabad')
-- where phone = '91YYYYYYYYYY';
