-- VRASS: each action now has a bigger effect, so a mission takes about ten
-- actions instead of forty to eighty. Apply after 20261229000000_class_results.sql.
-- Safe to re-run. Apply it together with the app release: the app and this
-- function must use the same numbers (src/lib/gameplay/actions.ts).

create or replace function public.replay_mission(
  p_region_id text,
  p_level integer,
  p_difficulty text,
  p_actions text[]
)
returns jsonb
language plpgsql stable set search_path = public
as $$
declare
  v_mission public.mission_catalog%rowtype;
  v_action text;
  v_cost_credits integer;
  v_cost_energy integer;
  pollution integer := 78;
  biodiversity integer := 22;
  water integer := 31;
  fish integer := 18;
  trees integer := 23;
  drones integer := 3;
  credits integer;
  energy integer;
begin
  select * into v_mission from public.mission_catalog
  where region_id = p_region_id and level = p_level;
  if not found then
    raise exception 'Unknown mission: % level %', p_region_id, p_level using errcode = '22023';
  end if;

  credits := v_mission.starting_credits;
  energy := v_mission.starting_energy;

  if p_difficulty = 'easy' then
    pollution := pollution - 20; biodiversity := biodiversity + 12; water := water + 15;
    fish := fish + 14; trees := trees + 8; drones := drones + 1;
    credits := credits + 600; energy := energy + 60;
  elsif p_difficulty = 'hard' then
    pollution := pollution + 4; biodiversity := biodiversity - 6; water := water - 7;
    fish := fish - 5; trees := trees - 3; drones := drones - 1;
    credits := credits - 50; energy := energy - 40;
  elsif p_difficulty is distinct from 'normal' then
    raise exception 'Invalid difficulty' using errcode = '22023';
  end if;

  foreach v_action in array p_actions loop
    v_cost_credits := case v_action
      when 'clean_waste' then 150 when 'plant_tree' then 300 when 'build_filter' then 300 else 0 end;
    v_cost_energy := case v_action
      when 'scan_water' then 10 when 'deploy_drone' then 30 else 0 end;

    if v_action is null or v_action not in (
      'clean_waste', 'plant_tree', 'scan_water', 'deploy_drone',
      'build_filter', 'open_map', 'analyze_area', 'return_base'
    ) then
      raise exception 'Invalid action' using errcode = '22023';
    end if;

    if v_cost_credits > credits or v_cost_energy > energy then
      raise exception 'Mission objective not met: action % is not affordable', v_action
        using errcode = 'P0001';
    end if;
    credits := credits - v_cost_credits;
    energy := energy - v_cost_energy;

    case v_action
      when 'clean_waste' then
        if pollution > 0 then
          pollution := greatest(0, pollution - 15);
          fish := least(100, fish + 9);
        end if;
      when 'plant_tree' then
        trees := trees + 10;
        biodiversity := least(100, biodiversity + 10);
      when 'deploy_drone' then
        drones := drones + 1;
      when 'build_filter' then
        water := least(100, water + 16);
        fish := least(100, fish + 12);
      else
        null;
    end case;
  end loop;

  return jsonb_build_object(
    'pollution', pollution, 'biodiversity', biodiversity, 'waterQuality', water,
    'fishPopulation', fish, 'trees', trees, 'drones', drones,
    'credits', credits, 'energy', energy
  );
end;
$$;

revoke all on function public.replay_mission(text, integer, text, text[])
  from public, anon, authenticated;
