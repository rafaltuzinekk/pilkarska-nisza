-- W Okienko: atomowy zapis jednego strzału i ukrycie poprawnych wartości przed klientem.
-- Uruchom cały plik naraz, po 001 i 002. Można go bezpiecznie powtórzyć.

begin;

-- Gra to jeden wiersz na sesję i edycję: pierwszy strzał go tworzy, kolejne dopisują wpis
-- { questionId, orderIndex, guess, points } do guesses_json i zwiększają total_score.
-- Zwraca { inserted, totalScore, guesses } ze stanem po zapisie. Gdy na to pytanie był już
-- strzał, niczego nie zmienia i zwraca inserted = false z pierwszym strzałem.
-- Punkty liczy wcześniej serwer (lib/okienko/scoring.ts).
create or replace function public.submit_okienko_guess(
  p_edition_id  uuid,
  p_session_id  text,
  p_question_id uuid,
  p_guess       numeric,
  p_points      int
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_order_index smallint;
  v_inserted    boolean;
  v_total       int;
  v_guesses     jsonb;
begin
  if p_guess is null or p_guess < 0 then
    raise exception 'Niepoprawny strzał';
  end if;
  if p_points is null or p_points not between 0 and 100 then
    raise exception 'Punkty poza zakresem 0-100';
  end if;

  select q.order_index into v_order_index
  from public.okienko_questions q
  where q.id = p_question_id and q.edition_id = p_edition_id;
  if not found then
    raise exception 'Pytanie nie należy do tej edycji';
  end if;

  -- Konflikt blokuje wiersz, a warunek WHERE widzi jego najnowszą wersję. Dlatego dwa
  -- równoczesne strzały tej samej sesji nie zgubią się ani nie zdublują.
  insert into public.okienko_guesses as g (edition_id, session_id, total_score, guesses_json)
  values (
    p_edition_id,
    p_session_id,
    p_points,
    jsonb_build_array(jsonb_build_object(
      'questionId', p_question_id,
      'orderIndex', v_order_index,
      'guess', p_guess,
      'points', p_points
    ))
  )
  on conflict (edition_id, session_id) do update
  set guesses_json = g.guesses_json || excluded.guesses_json,
      total_score  = g.total_score + excluded.total_score
  where not g.guesses_json @> jsonb_build_array(jsonb_build_object('questionId', p_question_id))
  returning g.total_score, g.guesses_json into v_total, v_guesses;

  v_inserted := found;
  if not v_inserted then
    select g.total_score, g.guesses_json into v_total, v_guesses
    from public.okienko_guesses g
    where g.edition_id = p_edition_id and g.session_id = p_session_id;
  end if;

  return jsonb_build_object(
    'inserted', v_inserted,
    'totalScore', v_total,
    'guesses', v_guesses
  );
end;
$$;

-- Supabase domyślnie daje EXECUTE na nowych funkcjach także rolom anon i authenticated.
revoke execute on function public.submit_okienko_guess(uuid, text, uuid, numeric, int)
  from public, anon, authenticated;
grant execute on function public.submit_okienko_guess(uuid, text, uuid, numeric, int)
  to service_role;

-- Migracja 001 pozwalała klientowi czytać całą tabelę pytań, razem z correct_value.
-- Pytania podaje teraz wyłącznie GET /api/okienko/today, bez poprawnych wartości.
revoke select on table public.okienko_questions from anon, authenticated;
drop policy if exists "Publiczny odczyt pytań W Okienko" on public.okienko_questions;

-- API Supabase ma od razu zobaczyć nową funkcję.
notify pgrst, 'reload schema';

commit;
