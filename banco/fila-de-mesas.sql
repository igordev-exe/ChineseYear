-- Fila de mesas: o QR code diz só o jogo, e o banco escolhe a mesa.
-- 1) Já está sentado nesse jogo? Volta pra mesma mesa.
-- 2) Senão, vai pra mesa com vaga que está mais cheia.
-- 3) Todas cheias (ou p_new)? Usa uma mesa vazia ou cria outra.
-- Truco e dominó com partida rolando não recebem gente nova, porque os times já estão montados.
create or replace function public.join_game(p_token uuid, p_game text, p_new boolean default false)
returns uuid
language plpgsql
security definer
set search_path to 'public', 'extensions'
as $function$
declare
  v uuid := _player(p_token);
  b game_tables;
  t uuid;
  n int;
begin
  perform _require_open();
  -- Um por vez em cada jogo: dois celulares não pegam a mesma vaga nem criam mesa repetida.
  perform pg_advisory_xact_lock(hashtext('join_game:' || p_game));

  if not p_new then
    select g.id into t
    from table_seats s join game_tables g on g.id = s.table_id
    where s.player_id = v and g.game = p_game and g.status <> 'fechada'
    order by exists (select 1 from matches m where m.table_id = g.id and m.status = 'em_andamento') desc, s.seated_at desc
    limit 1;
    if t is not null then return t; end if;
  end if;

  select x.id into t
  from (
    select g.id, g.sort, g.max_players,
      (select count(*) from table_seats s where s.table_id = g.id) as gente,
      exists (select 1 from matches m where m.table_id = g.id and m.status = 'em_andamento') as jogando,
      greatest(
        (select max(s.seated_at) from table_seats s where s.table_id = g.id),
        (select max(coalesce(m.ended_at, m.updated_at)) from matches m where m.table_id = g.id)
      ) as mexeu
    from game_tables g
    where g.game = p_game and g.status <> 'fechada'
  ) x
  where x.gente < x.max_players
    and (not p_new or x.gente = 0)
    and (x.gente = 0 or not x.jogando or p_game not in ('truco', 'domino'))
    -- Mesa esquecida (gente que foi embora sem levantar) não recebe ninguém.
    and (x.gente = 0 or x.mexeu > now() - (case p_game when 'poker' then 60 else 30 end) * interval '1 minute')
  order by x.gente desc, x.sort
  limit 1;

  if t is null then
    select * into b from game_tables where game = p_game and status <> 'fechada' order by sort limit 1;
    if b.id is null then raise exception 'A banca fechou esse jogo.'; end if;
    select count(*) + 1 into n from game_tables where game = p_game;
    if n > 20 then raise exception 'Já tem mesa demais desse jogo. Espere abrir uma vaga.'; end if;
    insert into game_tables (game, name, dealer, max_players, min_bet, sort)
    values (p_game, split_part(b.name, ' · ', 1) || ' · Mesa ' || n, b.dealer, b.max_players, b.min_bet, b.sort + 10 * (n - 1))
    returning id into t;
  end if;

  perform sit(p_token, t);
  return t;
end $function$;

grant execute on function public.join_game(uuid, text, boolean) to anon, authenticated;
