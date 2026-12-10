import './globals.css';
import Providers from '@/context/Providers';
import Header, { MobileTabBar } from '@/components/Header';
import Footer, { WhatsAppFloat } from '@/components/Footer';
import AuthModal from '@/components/AuthModal';
import LocationModal from '@/components/LocationModal';
import { getSite, sget } from '@/lib/server';
import { img } from '@/lib/format';

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000';

export async function generateMetadata() {
  const site = await getSite();
  const icon = img(site.brand.favicon) || '/icon.svg';
  return {
    metadataBase: new URL(SITE_URL),
    title: { default: site.seo?.title || site.brand.name, template: `%s | ${site.brand.name}` },
    description: site.seo?.description,
    keywords: site.seo?.keywords,
    applicationName: site.brand.name,
    icons: { icon, apple: img(site.brand.appIcon) || icon },
    openGraph: { type: 'website', siteName: site.brand.name, images: img(site.brand.ogImage) ? [site.brand.ogImage] : undefined, locale: 'en_IN' },
    twitter: { card: 'summary_large_image' },
  };
}

export const viewport = { themeColor: '#1f5a2e', width: 'device-width', initialScale: 1 };

export default async function RootLayout({ children }) {
  const [site, cats, menus] = await Promise.all([getSite(), sget('/categories', { revalidate: 300 }), sget('/menus', { revalidate: 300 })]);
  const categories = cats?.data || [];
  const footerMenu = (menus?.data || []).find((m) => m.location === 'footer');
  const org = {
    '@context': 'https://schema.org', '@type': 'GroceryStore', name: site.brand.name, url: SITE_URL, logo: img(site.brand.logo) || undefined,
    telephone: site.contact.phones?.[0], email: site.contact.supportEmail, address: site.contact.address,
    sameAs: Object.values(site.social || {}).filter(Boolean),
  };
  return (
    <html lang="en">
      <body className="flex min-h-screen flex-col">
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(org) }} />
        <Providers site={site}>
          <Header categories={categories} />
          <main className="flex-1">{children}</main>
          <Footer site={site} menu={footerMenu} categories={categories} />
          <MobileTabBar />
          {/* <WhatsAppFloat number={site.contact.whatsapp} name={site.brand.name} /> */}
          <AuthModal />
          <LocationModal />
        </Providers>
      </body>
    </html>
  );
}
