// Signs release builds with Peek's own key instead of the shared debug key, which the Solana dApp Store rejects.
// Active only when PEEK_KEYSTORE_FILE is set at prebuild time (CI sets it from repository secrets). The password is
// read from the environment by Gradle at build time, so it is never written into the generated project.
const { withAppBuildGradle } = require('expo/config-plugins');

const RELEASE_SIGNING = `
        release {
            storeFile file(System.getenv('PEEK_KEYSTORE_FILE'))
            storePassword System.getenv('PEEK_KEYSTORE_PASSWORD')
            keyAlias 'peek'
            keyPassword System.getenv('PEEK_KEYSTORE_PASSWORD')
        }`;

function addReleaseSigning(gradle) {
  if (gradle.includes("System.getenv('PEEK_KEYSTORE_FILE')")) return gradle;
  const withConfig = gradle.replace(/signingConfigs\s*\{/, (m) => m + RELEASE_SIGNING);
  const withBuildType = withConfig.replace(
    /(buildTypes\s*\{[\s\S]*?release\s*\{[\s\S]*?)signingConfig signingConfigs\.debug/,
    '$1signingConfig signingConfigs.release',
  );
  if (withConfig === gradle || withBuildType === withConfig) {
    // Never fall back to the debug key silently when a release key was asked for.
    throw new Error('with-release-signing: could not find the signing blocks in app/build.gradle');
  }
  return withBuildType;
}

module.exports = function withReleaseSigning(config) {
  if (!process.env.PEEK_KEYSTORE_FILE) return config;
  return withAppBuildGradle(config, (c) => {
    c.modResults.contents = addReleaseSigning(c.modResults.contents);
    return c;
  });
};
module.exports.addReleaseSigning = addReleaseSigning;
