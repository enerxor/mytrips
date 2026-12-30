-- Baza za račune (Supabase projekt "mytrips"). Primijenjeno 29. 12. 2026., putovanja (p) 30. 12. 2026.
create table public.oznake (
  korisnik uuid not null default auth.uid() references auth.users(id) on delete cascade,
  id text not null check (id ~ '^(c[A-Z]{2}|[gvp][0-9]{1,12})$'),
  podaci jsonb check (pg_column_size(podaci) < case when id like 'p%' then 64000 else 20000 end),  -- null znači obrisano
  izmjena bigint not null check (izmjena > 0),           -- ms, sat uređaja; novija izmjena pobjeđuje
  primary key (korisnik, id)
);
alter table public.oznake enable row level security;
revoke all on public.oznake from anon, authenticated;
grant select, insert, update, delete on public.oznake to authenticated;
create policy "samo svoje" on public.oznake for all to authenticated
  using (korisnik = (select auth.uid())) with check (korisnik = (select auth.uid()));

-- da jedan račun ne može napuniti besplatnu bazu
create function public.najvise_oznaka() returns trigger language plpgsql set search_path = '' as $$
begin
  if (select count(*) from public.oznake where korisnik = new.korisnik) >= 10000
     and not exists (select 1 from public.oznake where korisnik = new.korisnik and id = new.id) then
    raise exception 'previše oznaka';
  end if;
  return new;
end $$;
create trigger najvise_oznaka before insert on public.oznake for each row execute function public.najvise_oznaka();
revoke execute on function public.najvise_oznaka() from public, anon, authenticated;

create function public.obrisi_racun() returns void language sql security definer set search_path = '' as $$
  delete from auth.users where id = (select auth.uid());
$$;
revoke execute on function public.obrisi_racun() from public, anon;
grant execute on function public.obrisi_racun() to authenticated;
