// iOS universal links: lets https://<site>/products/... open the Shimla Orchids app when installed.
// IOS_TEAM_ID = Apple Developer Team ID. Served as JSON without extension (Apple requirement).

export function GET() {
  const team = process.env.IOS_TEAM_ID;
  const appIDs = team ? [`${team}.com.shimlaorchids.customer`] : [];
  const body = {
    applinks: {
      details: [{ appIDs, components: ['/products/*', '/p/*', '/orders/*', '/account*', '/cart'].map((p) => ({ '/': p })) }],
    },
  };
  return Response.json(body, { headers: { 'Cache-Control': 'public, max-age=3600' } });
}
