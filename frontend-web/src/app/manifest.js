import { getSite } from '@/lib/server';
export default async function manifest() {
  const site = await getSite();
  const icon = site.brand?.appIcon || site.brand?.favicon || '/icon.svg';
  return {
    name: site.brand?.name || 'Shimla Orchards', short_name: site.brand?.name || 'Shimla Orchards', description: site.seo?.description,
    start_url: '/', display: 'standalone', background_color: '#ffffff', theme_color: '#15803d',
    icons: [{ src: icon, sizes: 'any', type: icon.endsWith('.svg') ? 'image/svg+xml' : 'image/png' }],
  };
}
