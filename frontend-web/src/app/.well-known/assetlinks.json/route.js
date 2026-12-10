// Android App Links verification. ANDROID_CERT_SHA256 = comma separated SHA-256 fingerprints of the
// app signing key (Play Console → App integrity) and, optionally, the upload/debug key.

export function GET() {
  const prints = (process.env.ANDROID_CERT_SHA256 || '').split(',').map((s) => s.trim()).filter(Boolean);
  const body = prints.length ? [{
    relation: ['delegate_permission/common.handle_all_urls'],
    target: { namespace: 'android_app', package_name: 'com.shimlaorchids.customer', sha256_cert_fingerprints: prints },
  }] : [];
  return Response.json(body, { headers: { 'Cache-Control': 'public, max-age=3600' } });
}
