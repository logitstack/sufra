import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { cache } from 'react';
import RecipeImage from '@/components/RecipeImage';
import { createServerSupabase } from '@/app/lib/supabase-server';
import { CATEGORY_LABEL } from '@/app/lib/types';
import IngredientList from '@/app/(app)/recipe/[id]/ingredient-list';
import { forkSharedRecipe } from '@/app/(app)/recipe/[id]/actions';

// Public page: anyone with the link can read the recipe, no Sufra account needed.
export const dynamic = 'force-dynamic';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const loadShared = cache(async (token: string) => {
  if (!UUID.test(token)) return null;
  const supabase = createServerSupabase();
  const { data } = await supabase.rpc('get_shared_recipe', { token });
  return data as SharedRecipe | null;
});

type SharedRecipe = {
  id: string;
  name: string;
  author: string;
  author_handle: string | null;
  category: string;
  cuisine: string;
  servings_yield: number;
  total_time_min: number | null;
  source_url: string | null;
  image_path: string | null;
  notes: string | null;
  tags: string[] | null;
  ingredients: { display_name: string | null; quantity: number | null; unit: string | null; prep_note: string | null }[];
  steps: { step_number: number; content: string }[];
};

export async function generateMetadata({ params }: { params: { token: string } }): Promise<Metadata> {
  const recipe = await loadShared(params.token);
  if (!recipe) return { title: 'Sufra' };
  const description = `${recipe.cuisine} · serves ${recipe.servings_yield}${recipe.total_time_min ? ` · ${recipe.total_time_min} min` : ''}`;
  return {
    title: `${recipe.name} · Sufra`,
    description,
    robots: { index: false },
    openGraph: {
      title: recipe.name,
      description,
      images: recipe.image_path ? [recipe.image_path] : undefined
    }
  };
}

export default async function SharedRecipePage({ params }: { params: { token: string } }) {
  const recipe = await loadShared(params.token);
  if (!recipe) notFound();

  const supabase = createServerSupabase();
  const { data: { user } } = await supabase.auth.getUser();
  const signupHref = `/login?next=${encodeURIComponent(`/s/${params.token}`)}`;

  return (
    <div className="min-h-screen bg-paper">
      <header className="border-b border-beige-200 bg-beige-50/85">
        <div className="max-w-4xl mx-auto px-5 sm:px-8 h-16 flex items-center justify-between">
          <Link href={user ? '/library' : '/login'} className="wordmark text-3xl text-maroon-900 leading-none">
            sufra
          </Link>
          {!user && (
            <Link href={signupHref} className="text-sm text-maroon-700 hover:text-maroon-900 transition">
              Sign in
            </Link>
          )}
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-5 sm:px-8 pb-24 pt-6">
        <div className="relative aspect-[16/10] sm:aspect-[2/1] rounded-sm overflow-hidden bg-beige-100 shadow-card rise-in">
          <RecipeImage
            src={recipe.image_path}
            name={recipe.name}
            priority
            sizes="(max-width: 768px) 100vw, 900px"
            initialClassName="text-8xl"
          />
        </div>

        <header className="mt-10 rise-in delay-1">
          <p className="text-xs tracking-eyebrow uppercase text-beige-700 mb-3">{recipe.cuisine}</p>
          <h1 className="font-display text-5xl sm:text-6xl text-maroon-900 leading-[0.95] mb-5">{recipe.name}</h1>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 mb-6">
            <p className="text-sm text-ink/80">
              By <span className="text-maroon-900 font-medium">{recipe.author}</span>
              {recipe.author_handle && <span className="text-beige-700"> · {recipe.author_handle}</span>}
            </p>
            {recipe.source_url && (
              <a
                href={recipe.source_url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-sm text-maroon-700 hover:text-maroon-900 transition underline underline-offset-2 decoration-maroon-300"
              >
                Source
                <svg viewBox="0 0 24 24" className="w-3 h-3" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M7 17 17 7M7 7h10v10" />
                </svg>
              </a>
            )}
          </div>

          <div className="flex flex-wrap gap-6 sm:gap-8 py-4 border-y border-beige-200">
            <Stat label="Category" value={CATEGORY_LABEL[recipe.category as keyof typeof CATEGORY_LABEL] ?? recipe.category} />
            <Stat label="Cuisine" value={recipe.cuisine} />
            <Stat label="Servings" value={`${recipe.servings_yield}`} />
            {!!recipe.total_time_min && recipe.total_time_min > 0 && <Stat label="Time" value={`${recipe.total_time_min} min`} />}
          </div>
        </header>

        <div className="mt-12 grid grid-cols-1 lg:grid-cols-[1fr_1.5fr] gap-12 lg:gap-16">
          <section className="rise-in delay-2">
            <div className="lg:sticky lg:top-8">
              <IngredientList
                servingsYield={recipe.servings_yield}
                ingredients={recipe.ingredients.map(ing => ({
                  quantity: ing.quantity != null ? Number(ing.quantity) : null,
                  unit: ing.unit,
                  name: ing.display_name ?? '',
                  prep_note: ing.prep_note
                }))}
              />
            </div>
          </section>

          <section className="rise-in delay-3">
            <h2 className="font-display text-2xl text-maroon-900 mb-5">Method</h2>
            {recipe.steps.length === 0 ? (
              <p className="text-sm text-beige-700 italic">No method recorded.</p>
            ) : (
              <ol className="space-y-6">
                {recipe.steps.map((step, i) => (
                  <li key={i} className="flex gap-5">
                    <span className="font-display text-3xl text-maroon-300 leading-none tnum w-10 flex-shrink-0">
                      {(i + 1).toString().padStart(2, '0')}
                    </span>
                    <p className="text-base leading-relaxed text-ink/90 pt-1">{step.content}</p>
                  </li>
                ))}
              </ol>
            )}
          </section>
        </div>

        {recipe.notes && (
          <section className="mt-16 rise-in delay-4">
            <div className="rule mb-8" />
            <div className="max-w-2xl">
              <p className="text-xs tracking-eyebrow uppercase text-beige-700 mb-3">Notes</p>
              <p className="font-display italic text-lg text-ink/80 leading-relaxed">{recipe.notes}</p>
            </div>
          </section>
        )}

        {recipe.tags && recipe.tags.length > 0 && (
          <section className="mt-12 rise-in delay-5">
            <p className="text-xs tracking-eyebrow uppercase text-beige-700 mb-3">Tags</p>
            <div className="flex flex-wrap gap-2">
              {recipe.tags.map(tag => (
                <span key={tag} className="px-3 py-1 text-xs bg-beige-100 text-ink/70 rounded-sm border border-beige-200">{tag}</span>
              ))}
            </div>
          </section>
        )}

        <section className="mt-16 p-6 bg-beige-50 border border-beige-200 rounded-sm rise-in delay-6">
          {user ? (
            <form action={forkSharedRecipe.bind(null, params.token)} className="flex flex-wrap items-center justify-between gap-4">
              <p className="text-sm text-ink/80">Want to tweak it? Save your own copy.</p>
              <button className="px-5 py-2.5 bg-maroon-900 text-beige-50 rounded-sm hover:bg-maroon-700 transition text-sm font-medium">
                Save a copy to my library
              </button>
            </form>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <p className="font-display text-xl text-maroon-900">Keep this recipe</p>
                <p className="text-sm text-beige-700 mt-1">Sufra is a recipe library, meal planner and pantry. Free to join.</p>
              </div>
              <Link href={signupHref} className="px-5 py-2.5 bg-maroon-900 text-beige-50 rounded-sm hover:bg-maroon-700 transition text-sm font-medium">
                Save it to Sufra
              </Link>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-[10px] tracking-eyebrow uppercase text-beige-700">{label}</p>
      <p className="font-display text-lg text-maroon-900 mt-0.5">{value}</p>
    </div>
  );
}
