
// Dynamic config on top of app.json: build-time secrets (Maps keys) and the OTA server.
// Set these in your shell / EAS env before `expo prebuild` or a store build:
//   EXPO_PUBLIC_API_URL=https://api.shimlaorchids.com/api/v1
//   GOOGLE_MAPS_ANDROID_KEY=...   GOOGLE_MAPS_IOS_KEY=...
//   OTA_CHANNEL=production | staging
//   APP_LINK_DOMAIN=shimlaorchids.com

const API = (process.env.EXPO_PUBLIC_API_URL || 'https://shimlaapi.hbssuite.com/api/v1').replace(/\/$/, '');
const fs = require('node:fs');

const isWindows = process.platform === 'win32';

module.exports = ({ config }) => {
  const cert = './certs/certificate.pem';
  const signed = fs.existsSync(cert);
  const domain = process.env.APP_LINK_DOMAIN;

  // Merge expo-build-properties without creating duplicate plugin entries.
  const plugins = [...(config.plugins || [])];

  const buildPropertiesIndex = plugins.findIndex((plugin) =>
    Array.isArray(plugin)
      ? plugin[0] === 'expo-build-properties'
      : plugin === 'expo-build-properties'
  );

  const existingBuildProperties =
    buildPropertiesIndex >= 0 && Array.isArray(plugins[buildPropertiesIndex])
      ? plugins[buildPropertiesIndex][1] || {}
      : {};

  plugins.splice(
    buildPropertiesIndex >= 0 ? buildPropertiesIndex : plugins.length,
    buildPropertiesIndex >= 0 ? 1 : 0,
    [
      'expo-build-properties',
      {
        ...existingBuildProperties,
        android: {
          ...(existingBuildProperties.android || {}),
          // Windows: use Ninja 1.12.1 bundled with CMake 3.31.6.
          ...(isWindows ? { cmakeVersion: '3.31.6' } : {}),
        },
      },
    ]
  );

  return {
    ...config,

    plugins,

    // runtimeVersion = app version.
    runtimeVersion: { policy: 'appVersion' },

    updates: {
      url: `${API}/ota/manifest`,
      enabled: true,
      checkAutomatically: 'ON_LOAD',
      fallbackToCacheTimeout: 0,
      requestHeaders: {
        'expo-channel-name': process.env.OTA_CHANNEL || 'production',
      },
      ...(signed && {
        codeSigningCertificate: cert,
        codeSigningMetadata: {
          keyid: 'main',
          alg: 'rsa-v1_5-sha256',
        },
      }),
    },

    ios: {
      ...config.ios,
      config: {
        ...config.ios?.config,
        googleMapsApiKey: process.env.GOOGLE_MAPS_IOS_KEY,
      },
      infoPlist: {
        ...config.ios?.infoPlist,
        LSApplicationQueriesSchemes: [
          'tel',
          'mailto',
          'sms',
          'whatsapp',
          'tez',
          'phonepe',
          'paytmmp',
          'gpay',
        ],
      },
      ...(domain && {
        associatedDomains: [
          `applinks:${domain}`,
          `applinks:www.${domain}`,
        ],
      }),
    },

    android: {
      ...config.android,
      config: {
        ...config.android?.config,
        googleMaps: {
          ...config.android?.config?.googleMaps,
          apiKey: process.env.GOOGLE_MAPS_ANDROID_KEY,
        },
      },
      permissions: [
        'ACCESS_COARSE_LOCATION',
        'ACCESS_FINE_LOCATION',
        'POST_NOTIFICATIONS',
        'VIBRATE',
        'CAMERA',
      ],
      softwareKeyboardLayoutMode: 'resize',

      ...(domain && {
        intentFilters: [
          {
            action: 'VIEW',
            autoVerify: true,
            category: ['BROWSABLE', 'DEFAULT'],
            data: ['products', 'p', 'orders', 'account', 'cart'].flatMap(
              (seg) =>
                [domain, `www.${domain}`].map((host) => ({
                  scheme: 'https',
                  host,
                  pathPrefix: `/${seg}`,
                }))
            ),
          },
        ],
      }),
    },

    extra: {
      ...config.extra,
      apiUrl: API,
    },
  };
};
