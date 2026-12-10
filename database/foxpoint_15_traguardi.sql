-- ============================================================
-- Fox Point · 15 · Traguardi
-- Da eseguire nell'SQL Editor di Supabase dopo lo script 14. Si può rieseguire senza danni.
--
-- 1) Berry: il valore scritto sul manifesto WANTED di ogni ricercato (lo inseriscono gli admin).
--    Serve ai traguardi "Taglia pesante" e "Miliardario" (somma dei Berry delle taglie riscosse).
-- 2) Fotografia al momento della riscossione: categoria della taglia, Berry e posizione PBI di
--    cacciatore e bersaglio. Servono a "Specialista", "Usurpatore", "Ammazzadraghi", "Il re è caduto":
--    non è uno storico della classifica, solo com'erano le cose quel giorno.
-- 3) Traguardi della classifica PBI (Top 50, 20, 10, 5, 1°): una volta raggiunti restano per sempre.
--    Si registrano da soli quando la sincronizzazione del mattino aggiorna le posizioni.
-- ============================================================

-- 1) Berry sul manifesto
alter table bounties add column if not exists berry bigint;
alter table bounties drop constraint if exists bounties_berry_check;
alter table bounties add constraint bounties_berry_check check (berry is null or berry >= 0);

-- 2) Fotografia alla riscossione
alter table claims add column if not exists category_snapshot text;
alter table claims add column if not exists berry_snapshot bigint;
alter table claims add column if not exists target_rank_snapshot int;
alter table claims add column if not exists hunter_rank_snapshot int;

-- nome scelto perché parta dopo trg_claims_before_insert, che completa la riga (i trigger "before" partono in ordine alfabetico)
create or replace function claims_trophy_snapshot() returns trigger
language plpgsql security definer set search_path = public as $$
declare b bounties;
begin
  select * into b from bounties where id = new.bounty_id;
  new.category_snapshot    := coalesce(new.category_snapshot, b.category);
  new.berry_snapshot       := coalesce(new.berry_snapshot, b.berry);
  new.target_rank_snapshot := coalesce(new.target_rank_snapshot, (select pro_rank from bladers where id = new.target_id));
  new.hunter_rank_snapshot := coalesce(new.hunter_rank_snapshot, (select pro_rank from bladers where id = new.hunter_id));
  return new;
end $$;
drop trigger if exists trg_claims_ztrophy on claims;
create trigger trg_claims_ztrophy before insert on claims for each row execute function claims_trophy_snapshot();

-- Berry inserito dopo: completa le riscossioni di quella taglia che non l'avevano ancora
create or replace function bounty_berry_fill() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.berry is not null and new.berry is distinct from old.berry then
    update claims set berry_snapshot = new.berry where bounty_id = new.id and berry_snapshot is null;
  end if;
  return new;
end $$;
drop trigger if exists trg_bounty_berry on bounties;
create trigger trg_bounty_berry after update of berry on bounties for each row execute function bounty_berry_fill();

-- Riscossioni già fatte: la categoria è quella attuale della taglia (la migliore stima possibile);
-- le posizioni PBI di allora non si conoscono, quindi restano vuote (quei traguardi valgono da oggi in poi)
update claims c set category_snapshot = b.category from bounties b
 where b.id = c.bounty_id and c.category_snapshot is null;
update claims c set berry_snapshot = b.berry from bounties b
 where b.id = c.bounty_id and c.berry_snapshot is null and b.berry is not null;

-- 3) Traguardi della classifica PBI
create table if not exists blader_trophies (
  blader_id uuid not null references bladers(id) on delete cascade,
  key text not null,
  unlocked_at timestamptz not null default now(),
  primary key (blader_id, key)
);
alter table blader_trophies enable row level security;
drop policy if exists "traguardi lettura" on blader_trophies;
create policy "traguardi lettura" on blader_trophies for select to authenticated
  using (blader_id in (select tm.blader_id from team_members tm where tm.team_id in (select my_team_ids())));
-- nessuna policy di scrittura: li scrive solo il database

create or replace function _pbi_trophies(p_blader uuid, p_rank int) returns void
language plpgsql security definer set search_path = public as $$
declare lim int;
begin
  if p_rank is null or p_rank < 1 then return; end if;
  foreach lim in array array[50, 20, 10, 5, 1] loop
    if p_rank <= lim then
      insert into blader_trophies (blader_id, key) values (p_blader, 'pbi' || lim) on conflict do nothing;
    end if;
  end loop;
end $$;

create or replace function bladers_pbi_trophies() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.pro_rank is distinct from old.pro_rank then perform _pbi_trophies(new.id, new.pro_rank); end if;
  return new;
end $$;
drop trigger if exists trg_bladers_pbi_trophies on bladers;
create trigger trg_bladers_pbi_trophies after update of pro_rank on bladers for each row execute function bladers_pbi_trophies();

-- chi è già in classifica oggi riceve subito i traguardi che gli spettano
select _pbi_trophies(id, pro_rank) from bladers where pro_rank is not null;

-- controllo: traguardi PBI registrati per i membri dei team
select b.nickname, b.pro_rank, string_agg(t.key, ', ' order by t.key) as traguardi
  from blader_trophies t join bladers b on b.id = t.blader_id
 where b.id in (select blader_id from team_members where status = 'active')
 group by b.nickname, b.pro_rank order by b.pro_rank;

-- 4) Berry letti dai manifesti WANTED (taglie della stagione in corso)
--    marcocarno: ฿ 1.000.000.000
update bounties b set berry = v.berry
  from (values ('marcocarno', 1000000000::bigint)) as v(nick, berry), bladers bl, seasons s
 where bl.nickname = v.nick and b.target_id = bl.id and s.id = b.season_id and s.is_active;
