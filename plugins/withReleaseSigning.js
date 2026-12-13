// Expo config plugin: sign the Android release build with a keystore supplied
// via environment variables (used by the GitHub Actions workflow).
// If ANDROID_KEYSTORE_PATH is not set, the generated project is left untouched
// (release falls back to the debug key), so local prebuilds keep working.
const { withAppBuildGradle } = require('expo/config-plugins');

module.exports = function withReleaseSigning(config) {
  return withAppBuildGradle(config, (cfg) => {
    if (!process.env.ANDROID_KEYSTORE_PATH) return cfg;
    let gradle = cfg.modResults.contents;
    if (gradle.includes('PITSTOP_RELEASE_SIGNING')) return cfg;

    const releaseSigning = `
        // PITSTOP_RELEASE_SIGNING
        release {
            storeFile file(System.getenv('ANDROID_KEYSTORE_PATH'))
            storePassword System.getenv('ANDROID_KEYSTORE_PASSWORD')
            keyAlias System.getenv('ANDROID_KEY_ALIAS')
            keyPassword System.getenv('ANDROID_KEY_PASSWORD')
        }`;

    gradle = gradle.replace(/signingConfigs\s*\{/, (m) => m + releaseSigning);
    gradle = gradle.replace(
      /(buildTypes\s*\{[\s\S]*?release\s*\{[\s\S]*?)signingConfig signingConfigs\.debug/,
      '$1signingConfig signingConfigs.release'
    );

    if (!gradle.includes('signingConfig signingConfigs.release')) {
      throw new Error('withReleaseSigning: could not patch release signingConfig in build.gradle');
    }
    cfg.modResults.contents = gradle;
    return cfg;
  });
};
