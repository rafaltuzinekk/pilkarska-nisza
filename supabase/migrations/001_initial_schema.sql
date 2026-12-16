-- Piłkarska Nisza: schemat początkowy dla 3 trybów gry.
-- Uruchom cały plik naraz. Wszystko jest w jednej transakcji: błąd nie zostawia połowy schematu.

begin;

-- ---------------------------------------------------------------------------
-- Wspólne: dzienna edycja
-- ---------------------------------------------------------------------------

create table public.daily_editions (
  id             uuid        primary key default gen_random_uuid(),
  play_date      date        not null unique,
  edition_number int         not null unique,
  is_published   boolean     not null default false,
  created_at     timestamptz not null default now()
);

comment on column public.daily_editions.play_date is 'Dzień gry w strefie Europe/Warsaw.';

-- ---------------------------------------------------------------------------
-- Tryb 1: Piłkarska Nisza
-- ---------------------------------------------------------------------------

create table public.nisza_questions (
  id            uuid     primary key default gen_random_uuid(),
  edition_id    uuid     not null references public.daily_editions (id) on delete cascade,
  order_index   smallint not null check (order_index between 1 and 5),
  prompt_text   text     not null,
  hint_category text     not null,
  unique (edition_id, order_index)
);

create table public.nisza_answers (
  id             uuid          primary key default gen_random_uuid(),
  question_id    uuid          not null references public.nisza_questions (id) on delete cascade,
  canonical_name text          not null,
  aliases        jsonb         not null default '[]'::jsonb,
  tier           text          not null
                 check (tier in ('TRYBUNA', 'LAWKA', 'WYJSCIOWA_11', 'KAPITAN', 'ZLOTA_PILKA')),
  points         smallint      not null check (points in (10, 30, 55, 85, 100)),
  is_golden      boolean       not null default false,
  prior_percent  numeric(5, 2) not null check (prior_percent >= 0 and prior_percent <= 100),
  picks_count    int           not null default 0 check (picks_count >= 0),
  note           text,
  -- Klucz upsertu w seedzie: ponowny zapis zachowuje id i picks_count odpowiedzi.
  unique (question_id, canonical_name),
  constraint nisza_answers_golden_consistency check (
    (is_golden = true and tier = 'ZLOTA_PILKA' and points = 100)
    or (is_golden = false and tier <> 'ZLOTA_PILKA')
  )
);

-- Maksymalnie jedna Złota Piłka na pytanie.
create unique index nisza_answers_one_golden_per_question
  on public.nisza_answers (question_id)
  where is_golden = true;

create table public.nisza_submissions (
  id           uuid        primary key default gen_random_uuid(),
  edition_id   uuid        not null references public.daily_editions (id) on delete cascade,
  session_id   text        not null,
  total_score  smallint    not null check (total_score between 0 and 500),
  answers_json jsonb       not null,
  created_at   timestamptz not null default now(),
  unique (edition_id, session_id)
);

-- ---------------------------------------------------------------------------
-- Tryb 2: W Okienko (Faza 4)
-- ---------------------------------------------------------------------------

create table public.okienko_questions (
  id            uuid     primary key default gen_random_uuid(),
  edition_id    uuid     not null references public.daily_editions (id) on delete cascade,
  order_index   smallint not null check (order_index between 1 and 5),
  prompt_text   text     not null,
  correct_value numeric  not null,
  unit_label    text,
  source_note   text,
  unique (edition_id, order_index)
);

create table public.okienko_guesses (
  id           uuid        primary key default gen_random_uuid(),
  edition_id   uuid        not null references public.daily_editions (id) on delete cascade,
  session_id   text        not null,
  total_score  int         not null check (total_score >= 0),
  guesses_json jsonb       not null,
  created_at   timestamptz not null default now(),
  unique (edition_id, session_id)
);

-- ---------------------------------------------------------------------------
-- Tryb 3: More / Less (Faza 5)
-- ---------------------------------------------------------------------------

create table public.moreless_pairs (
  id             uuid     primary key default gen_random_uuid(),
  edition_id     uuid     not null references public.daily_editions (id) on delete cascade,
  category_index smallint not null check (category_index between 1 and 3),
  round_index    smallint not null check (round_index between 1 and 5),
  category_title text     not null,
  stat_label     text     not null,
  item_a_json    jsonb    not null,
  item_b_json    jsonb    not null,
  unique (edition_id, category_index, round_index)
);

create table public.moreless_submissions (
  id           uuid        primary key default gen_random_uuid(),
  edition_id   uuid        not null references public.daily_editions (id) on delete cascade,
  session_id   text        not null,
  total_score  smallint    not null check (total_score between 0 and 15),
  results_json jsonb       not null,
  created_at   timestamptz not null default now(),
  unique (edition_id, session_id)
);

-- ---------------------------------------------------------------------------
-- Indeksy
-- ---------------------------------------------------------------------------
-- Wyszukiwanie po play_date, edition_id i question_id obsługują już indeksy, które PostgreSQL
-- tworzy dla ograniczeń UNIQUE powyżej (kolumna wiodąca), więc ich nie dublujemy.
-- Poniższe służą histogramom i percentylom: rozkład total_score w obrębie edycji.

create index nisza_submissions_edition_score_idx
  on public.nisza_submissions (edition_id, total_score);
create index okienko_guesses_edition_score_idx
  on public.okienko_guesses (edition_id, total_score);
create index moreless_submissions_edition_score_idx
  on public.moreless_submissions (edition_id, total_score);

-- ---------------------------------------------------------------------------
-- Uprawnienia ról (GRANT decyduje o dostępie do tabeli, RLS o widocznych wierszach)
-- ---------------------------------------------------------------------------

revoke all on table
  public.daily_editions,
  public.nisza_questions, public.nisza_answers, public.nisza_submissions,
  public.okienko_questions, public.okienko_guesses,
  public.moreless_pairs, public.moreless_submissions
from anon, authenticated;

-- Klient: tylko odczyt treści. Tabele z wynikami graczy celowo pominięte.
grant select on table
  public.daily_editions,
  public.nisza_questions, public.nisza_answers,
  public.okienko_questions,
  public.moreless_pairs
to anon, authenticated;

-- Serwer i skrypty (SUPABASE_SECRET_KEY działa jako service_role).
grant select, insert, update, delete on table
  public.daily_editions,
  public.nisza_questions, public.nisza_answers, public.nisza_submissions,
  public.okienko_questions, public.okienko_guesses,
  public.moreless_pairs, public.moreless_submissions
to service_role;

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------

alter table public.daily_editions       enable row level security;
alter table public.nisza_questions      enable row level security;
alter table public.nisza_answers        enable row level security;
alter table public.nisza_submissions    enable row level security;
alter table public.okienko_questions    enable row level security;
alter table public.okienko_guesses      enable row level security;
alter table public.moreless_pairs       enable row level security;
alter table public.moreless_submissions enable row level security;

-- Edycja jest publiczna, gdy ją opublikowano i nadszedł jej dzień w Polsce.
-- Warunek daty chroni pytania przygotowane na kolejne dni.
create policy "Publiczny odczyt opublikowanych edycji"
  on public.daily_editions for select
  to anon, authenticated
  using (is_published = true and play_date <= (now() at time zone 'Europe/Warsaw')::date);

-- Podzapytania poniżej same podlegają RLS tabel nadrzędnych, więc widzą tylko publiczne edycje.
-- is_published jest powtórzone, żeby reguła była czytelna i nie zależała od jednej polityki.
create policy "Publiczny odczyt pytań Niszy"
  on public.nisza_questions for select
  to anon, authenticated
  using (exists (
    select 1 from public.daily_editions e
    where e.id = nisza_questions.edition_id and e.is_published = true
  ));

create policy "Publiczny odczyt odpowiedzi Niszy"
  on public.nisza_answers for select
  to anon, authenticated
  using (exists (
    select 1
    from public.nisza_questions q
    join public.daily_editions e on e.id = q.edition_id
    where q.id = nisza_answers.question_id and e.is_published = true
  ));

create policy "Publiczny odczyt pytań W Okienko"
  on public.okienko_questions for select
  to anon, authenticated
  using (exists (
    select 1 from public.daily_editions e
    where e.id = okienko_questions.edition_id and e.is_published = true
  ));

create policy "Publiczny odczyt par More / Less"
  on public.moreless_pairs for select
  to anon, authenticated
  using (exists (
    select 1 from public.daily_editions e
    where e.id = moreless_pairs.edition_id and e.is_published = true
  ));

-- nisza_submissions, okienko_guesses, moreless_submissions: brak polityk = brak dostępu z klienta.
-- Zapis i odczyt wyłącznie przez Route Handlers z kluczem serwerowym.

commit;
