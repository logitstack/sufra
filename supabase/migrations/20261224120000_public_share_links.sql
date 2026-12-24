-- =============================================================================
-- PUBLIC SHARE LINKS: share a recipe with anyone, Sufra account or not.
-- The owner turns on a link, which sets a random share_token on the recipe.
-- Anyone holding /s/<token> can read that one recipe; turning the link off
-- (token -> null) breaks it at once. RLS stays closed to anon: the read goes
-- through get_shared_recipe, which returns only the recipe the token names.
--
-- Run after 20261028140000_recipe_ratings.sql. Safe to re-run.
-- =============================================================================

alter table recipes add column if not exists share_token uuid;
create unique index if not exists recipes_share_token_idx
  on recipes (share_token) where share_token is not null;

create or replace function public.get_shared_recipe(token uuid)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select jsonb_build_object(
    'id',             r.id,
    'name',           r.name,
    'author',         r.author,
    'author_handle',  r.author_handle,
    'category',       r.category,
    'cuisine',        r.cuisine,
    'servings_yield', r.servings_yield,
    'total_time_min', r.total_time_min,
    'source_url',     r.source_url,
    'image_path',     r.image_path,
    'notes',          r.notes,
    'tags',           r.tags,
    'ingredients', coalesce((
      select jsonb_agg(jsonb_build_object(
        'ingredient_id', ri.ingredient_id,
        'display_name',  coalesce(ri.display_name, i.canonical_name, ri.raw_text),
        'quantity',      ri.quantity,
        'unit',          ri.unit,
        'prep_note',     ri.prep_note,
        'order_index',   ri.order_index,
        'raw_text',      ri.raw_text
      ) order by ri.order_index)
      from recipe_ingredients ri
      left join ingredients i on i.id = ri.ingredient_id
      where ri.recipe_id = r.id
    ), '[]'::jsonb),
    'steps', coalesce((
      select jsonb_agg(jsonb_build_object('step_number', s.step_number, 'content', s.content)
                       order by s.step_number)
      from recipe_steps s
      where s.recipe_id = r.id
    ), '[]'::jsonb)
  )
  from recipes r
  where token is not null and r.share_token = token;
$$;

grant execute on function public.get_shared_recipe(uuid) to anon, authenticated;
