const { withAndroidManifest } = require('@expo/config-plugins');

module.exports = function withPiP(config) {
  return withAndroidManifest(config, (config) => {
    const mainApp = config.modResults.manifest.application[0];
    if (Array.isArray(mainApp.activity)) {
      const mainActivity = mainApp.activity.find(
        (a) => a.$ && (a.$['android:name'] === '.MainActivity' || a.$['android:name']?.endsWith('MainActivity'))
      );
      if (mainActivity) {
        mainActivity.$['android:supportsPictureInPicture'] = 'true';
        mainActivity.$['android:configChanges'] =
          'keyboard|keyboardHidden|orientation|screenSize|screenLayout|smallestScreenSize|uiMode';
      }
    }
    return config;
  });
};
