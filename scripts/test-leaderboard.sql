\set ON_ERROR_STOP on
begin;
set local role anon;
insert into public.leaderboard (nickname, score) values ('Cousin_1', 87);

do $$
begin
  if not exists (select from public.leaderboard where nickname = 'Cousin_1' and score = 87 and created_at is not null) then
    raise exception 'Anonymous role could not read a valid submission';
  end if;
  begin
    insert into public.leaderboard (nickname, score) values ('Cousin_1', 101);
    raise exception 'Invalid score accepted';
  exception when check_violation then null;
  end;
  begin
    insert into public.leaderboard (nickname, score) values ('bad nickname!', 20);
    raise exception 'Invalid nickname accepted';
  exception when check_violation then null;
  end;
  begin
    insert into public.leaderboard (nickname, score, created_at) values ('Cousin_2', 88, '2000-01-01');
    raise exception 'Timestamp override accepted';
  exception when insufficient_privilege then null;
  end;
  begin
    update public.leaderboard set score = 90 where nickname = 'Cousin_1';
    raise exception 'Update was not denied';
  exception when insufficient_privilege then null;
  end;
  begin
    delete from public.leaderboard where nickname = 'Cousin_1';
    raise exception 'Delete was not denied';
  exception when insufficient_privilege then null;
  end;
end $$;

set local role authenticated;
insert into public.leaderboard (nickname, score) values ('Cousin_2', 50);
do $$
begin
  if (select count(*) from public.leaderboard) <> 2 then
    raise exception 'Authenticated role could not read both submissions';
  end if;
end $$;
rollback;
\echo Leaderboard permissions and constraints passed.
