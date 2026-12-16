-- Piłkarska Nisza: atomowy zapis wyniku gracza.
-- Uruchom cały plik naraz, po 001. Można go bezpiecznie powtórzyć (create or replace).

begin;

-- Zwraca true, gdy wynik jest nowy, i false, gdy ta sesja zapisała już wynik tej edycji.
-- Duplikat niczego nie zmienia, więc klient może bez szkody wysłać wynik ponownie.
-- Punkty i przynależność odpowiedzi sprawdza wcześniej serwer (verifySubmission).
create or replace function public.submit_nisza_result(
  p_edition_id   uuid,
  p_session_id   text,
  p_total_score  smallint,
  p_answers_json jsonb,
  p_answer_ids   uuid[]
)
returns boolean
language plpgsql
security invoker
set search_path = ''
as $$
begin
  insert into public.nisza_submissions (edition_id, session_id, total_score, answers_json)
  values (p_edition_id, p_session_id, p_total_score, p_answers_json)
  on conflict (edition_id, session_id) do nothing;

  if not found then
    return false;
  end if;

  -- Stała kolejność blokad: dwa równoczesne zapisy z tymi samymi odpowiedziami się nie zakleszczą.
  perform 1
  from public.nisza_answers a
  where a.id = any (p_answer_ids)
  order by a.id
  for no key update;

  update public.nisza_answers a
  set picks_count = a.picks_count + 1
  from public.nisza_questions q
  where q.id = a.question_id
    and q.edition_id = p_edition_id
    and a.id = any (p_answer_ids);

  return true;
end;
$$;

-- Supabase domyślnie daje EXECUTE na nowych funkcjach także rolom anon i authenticated.
revoke execute on function public.submit_nisza_result(uuid, text, smallint, jsonb, uuid[])
  from public, anon, authenticated;
grant execute on function public.submit_nisza_result(uuid, text, smallint, jsonb, uuid[])
  to service_role;

-- API Supabase ma od razu zobaczyć nową funkcję.
notify pgrst, 'reload schema';

commit;
