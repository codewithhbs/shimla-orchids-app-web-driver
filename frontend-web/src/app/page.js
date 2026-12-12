import Link from 'next/link';
import { ArrowRight, Bike, ShieldCheck, Truck, Leaf } from 'lucide-react';
import { getSite, sget, seoFor } from '@/lib/server';
import StoreProducts from '@/components/StoreProducts';
import RecentlyBought from '@/components/RecentlyBought';
import HeroSlider from '@/components/HeroSlider';
import { Stats, Features, Testimonials, SectionHead, CategoryGrid, Banners } from '@/components/Sections';
import { AppBadges } from '@/components/Footer';

export const revalidate = 60;
export const generateMetadata = () => seoFor('/');

const PERKS = [
  { icon: Bike, title: '15-Minute delivery', sub: 'Superfast to your door', tone: 'bg-green-50 text-green-600' },
  { icon: Leaf, title: 'Farm fresh', sub: 'Direct from Shimla orchards', tone: 'bg-lime-50 text-lime-600' },
  { icon: ShieldCheck, title: 'Quality checked', sub: '100% assured', tone: 'bg-sky-50 text-sky-600' },
  { icon: Truck, title: 'Free delivery', sub: 'On orders above ₹199', tone: 'bg-amber-50 text-amber-600' },
];

const SCROLL_X = 'flex overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden';

export default async function Home() {
  const [site, home, products] = await Promise.all([
    getSite(),
    sget('/home'),
    sget('/products', { params: { limit: 10 } }),
  ]);

  const allBanners = home?.data?.banners || [];
  const heroBanners = allBanners.filter((b) => b.placement !== 'promo_strip');
  const promoBanners = allBanners.filter((b) => b.placement === 'promo_strip');

  const cats = home?.data?.categories || [];
  const store = home?.data?.store;

  return (
    <div className="overflow-x-clip bg-white">


      {/* Hero */}
      {heroBanners.length > 0 && (
        <section className="container-x pt-3 sm:pt-5">
          <div className="overflow-hidden rounded-2xl">
            <HeroSlider banners={heroBanners} />
          </div>
        </section>
      )}

      {/* Perks: swipe on mobile, grid on desktop */}
      <section className="container-x pt-3">
        <div className={`snap-x gap-2 sm:grid sm:grid-cols-2 lg:grid-cols-4 lg:gap-3 ${SCROLL_X}`}>
          {PERKS.map(({ icon: Icon, title, sub, tone }) => (
            <div
              key={title}
              className="flex min-w-[200px] shrink-0 snap-start items-center gap-3 rounded-2xl border border-stone-100 p-3 sm:min-w-0"
            >
              <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${tone}`}>
                <Icon className="h-5 w-5" />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-bold text-stone-900">{title}</p>
                <p className="text-xs text-stone-500">{sub}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {cats.length > 0 && (
        <section className="container-x pt-6 sm:pt-8">
          <SectionHead title="Shop by category" href="/products" />
          <CategoryGrid categories={cats} />
        </section>
      )}

      <RecentlyBought />

      <section className="container-x pt-6 sm:pt-8">
        <SectionHead title="Fresh picks for you" sub="Handpicked today from our orchards & farms" href="/products" />
        <StoreProducts
          initial={products?.data || []}
          initialStore={store}
          params={{}}
          limit={10}
          rail
          empty={<p className="rounded-2xl bg-green-50 p-8 text-center text-stone-500">Products will appear here soon.</p>}
        />
      </section>

      {promoBanners.length > 0 && (
        <section className="container-x pt-6 sm:pt-8">
          <Banners banners={promoBanners} />
        </section>
      )}

      {cats.slice(0, 4).map((c) => (
        <CategoryRail key={c._id} c={c} store={store} />
      ))}


{site.stats?.length > 0 && (
  <section className="container-x pt-6 sm:pt-8">
    <div className="rounded-3xl bg-green-50 px-3 py-5 sm:px-5 sm:py-8 lg:px-8">
      <Stats stats={site.stats} />
    </div>
  </section>
)}


      {site.features?.length > 0 && (
        <section className="container-x pt-8 sm:pt-12">
          <SectionHead title={`Why ${site.brand.name}?`} sub="Freshness you can taste, service you can trust" />
          <Features items={site.features} />
        </section>
      )}

      {site.testimonials?.length > 0 && (
        <section className="container-x pt-8 sm:pt-12">
          <SectionHead title="Loved by our customers" />
          <Testimonials items={site.testimonials} />
        </section>
      )}

      {/* Partner + App */}
      <section className="container-x py-8 sm:py-12">
        <div className="grid gap-3 md:grid-cols-2 md:gap-4">
          <div className="flex flex-col justify-between gap-5 rounded-3xl border border-green-100 bg-gradient-to-br from-green-50 to-lime-100 p-5 sm:p-8">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-green-600">Join our fleet</p>
              <h3 className="mt-2 text-2xl font-extrabold text-stone-900 sm:text-3xl">
                {site.partner?.title || 'Become a delivery partner'}
              </h3>
              <p className="mt-2 text-sm text-stone-600 sm:text-base">{site.partner?.earningsText}</p>
            </div>
            <Link
              href="/delivery-partner"
              className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-green-600 px-6 text-sm font-bold text-white transition hover:bg-green-500 sm:w-fit"
            >
              Apply now <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="flex flex-col justify-between gap-5 rounded-3xl border border-amber-100 bg-gradient-to-br from-amber-50 to-orange-50 p-5 sm:p-8">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-apple">Order on the go</p>
              <h3 className="mt-2 text-2xl font-extrabold text-stone-900 sm:text-3xl">Get the {site.brand.name} app</h3>
              <p className="mt-2 text-sm text-stone-600 sm:text-base">Live order tracking, exclusive app offers and faster checkout.</p>
            </div>
            {site.apps?.android || site.apps?.ios ? (
              <AppBadges apps={site.apps} />
            ) : (
              <p className="text-sm font-semibold text-stone-500">Coming soon on Android & iOS</p>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}

async function CategoryRail({ c, store }) {
  const r = await sget('/products', { params: { category: c._id, limit: 10 } });
  if (!r?.data?.length) return null;
  return (
    <section className="container-x pt-6 sm:pt-8">
      <SectionHead title={c.name} href={`/products?category=${c.slug}`} />
      <StoreProducts initial={r.data} initialStore={store} params={{ category: c._id }} limit={10} rail />
    </section>
  );
}