-- VRASS: make "Lead Researcher" reachable
-- Apply after 20270101000000_stage_b_level_two.sql. Safe to re-run.
--
-- It asked for 1000 research points, but the two missions give 250 + 400.

update public.achievements
set condition_value = 650, description = 'Kumpulkan 650 research points'
where id = 'lead-researcher';

-- Players who already finished both missions should not have to play again.
insert into public.user_achievements (user_id, achievement_id)
select user_id, 'lead-researcher'
from public.user_progress
group by user_id
having sum(research_points) >= 650
on conflict (user_id, achievement_id) do nothing;
