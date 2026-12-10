
const API = (
  process.env.EXPO_PUBLIC_API_URL ||
  'https://shimlaapi.hbssuite.com/api/v1'
).replace(/\/$/, '');

const fs = require('node:fs');

const isWindows = process.platform === 'win32';

module.exports = ({ config }) => {
  const cert = './certs/certificate.pem';
  const signed = fs.existsSync(cert);

  const androidMapsKey = process.env.GOOGLE_MAPS_ANDROID_KEY;
  const iosMapsKey = process.env.GOOGLE_MAPS_IOS_KEY;

  // Preserve existing plugins and update their configuration safely.
  const plugins = [...(config.plugins || [])];

  // Configure expo-build-properties without duplicating it.
  const buildPropertiesIndex = plugins.findIndex((plugin) =>
    Array.isArray(plugin)
      ? plugin[0] === 'expo-build-properties'
      : plugin === 'expo-build-properties'
  );

  const existingBuildProperties =
    buildPropertiesIndex >= 0 &&
    Array.isArray(plugins[buildPropertiesIndex])
      ? plugins[buildPropertiesIndex][1] || {}
      : {};

  const updatedBuildProperties = [
    'expo-build-properties',
    {
      ...existingBuildProperties,
      android: {
        ...(existingBuildProperties.android || {}),
        ...(isWindows ? { cmakeVersion: '3.31.6' } : {}),
      },
    },
  ];

  if (buildPropertiesIndex >= 0) {
    plugins[buildPropertiesIndex] = updatedBuildProperties;
  } else {
    plugins.push(updatedBuildProperties);
  }

  // Configure react-native-maps plugin.
  const mapsPluginIndex = plugins.findIndex((plugin) =>
    Array.isArray(plugin)
      ? plugin[0] === 'react-native-maps'
      : plugin === 'react-native-maps'
  );

  const existingMapsPlugin =
    mapsPluginIndex >= 0 && Array.isArray(plugins[mapsPluginIndex])
      ? plugins[mapsPluginIndex][1] || {}
      : {};

  const updatedMapsPlugin = [
    'react-native-maps',
    {
      ...existingMapsPlugin,
      ...(androidMapsKey
        ? { androidGoogleMapsApiKey: androidMapsKey }
        : {}),
      ...(iosMapsKey
        ? { iosGoogleMapsApiKey: iosMapsKey }
        : {}),
    },
  ];

  if (mapsPluginIndex >= 0) {
    plugins[mapsPluginIndex] = updatedMapsPlugin;
  } else {
    plugins.push(updatedMapsPlugin);
  }

  return {
    ...config,

    plugins,

    // Runtime version
    runtimeVersion: {
      policy: 'appVersion',
    },

    // OTA Updates - Driver App
    updates: {
      // Separate OTA channel for driver app
      url: `${API}/ota/manifest?app=driver`,
      enabled: true,
      checkAutomatically: 'ON_LOAD',
      fallbackToCacheTimeout: 0,

      requestHeaders: {
        'expo-channel-name':
          process.env.OTA_CHANNEL || 'production',
      },

      // Code signing
      ...(signed && {
        codeSigningCertificate: cert,
        codeSigningMetadata: {
          keyid: 'main',
          alg: 'rsa-v1_5-sha256',
        },
      }),
    },

    // iOS Configuration
    ios: {
      ...config.ios,

      config: {
        ...config.ios?.config,
        ...(iosMapsKey
          ? { googleMapsApiKey: iosMapsKey }
          : {}),
      },

      infoPlist: {
        ...config.ios?.infoPlist,

        LSApplicationQueriesSchemes: [
          'tel',
          'comgooglemaps',
          'google.navigation',
          'waze',
        ],
      },
    },

    // Android Configuration
    android: {
      ...config.android,

      config: {
        ...config.android?.config,

        googleMaps: {
          ...config.android?.config?.googleMaps,
          ...(androidMapsKey
            ? { apiKey: androidMapsKey }
            : {}),
        },
      },

      permissions: [
        'ACCESS_COARSE_LOCATION',
        'ACCESS_FINE_LOCATION',
        'ACCESS_BACKGROUND_LOCATION',
        'FOREGROUND_SERVICE',
        'FOREGROUND_SERVICE_LOCATION',
        'POST_NOTIFICATIONS',
        'VIBRATE',
        'CAMERA',
        'WAKE_LOCK',
        'SYSTEM_ALERT_WINDOW',
        'USE_FULL_SCREEN_INTENT',
      ],

      softwareKeyboardLayoutMode: 'resize',
    },

    // Extra configuration
    extra: {
      ...config.extra,
      apiUrl: API,
    },
  };
};
