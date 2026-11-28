const { withAndroidManifest, withMainActivity } = require('@expo/config-plugins');

function withPipManifest(config) {
  return withAndroidManifest(config, async (config) => {
    const androidManifest = config.modResults;
    const mainApplication = androidManifest.manifest.application[0];
    
    if (Array.isArray(mainApplication.activity)) {
      mainApplication.activity.forEach((act) => {
        const name = act.$ && act.$['android:name'];
        if (name && (name === '.MainActivity' || name.endsWith('MainActivity'))) {
          act.$['android:supportsPictureInPicture'] = 'true';
          act.$['android:resizeableActivity'] = 'true';
          act.$['android:configChanges'] = 'keyboard|keyboardHidden|orientation|screenSize|screenLayout|smallestScreenSize|uiMode';
        }
      });
    }
    
    return config;
  });
}

function withPipMainActivity(config) {
  return withMainActivity(config, async (config) => {
    let contents = config.modResults.contents;

    if (contents.includes('enterPictureInPictureMode')) {
      return config;
    }

    const pipTrigger = `
  override fun onResume() {
    super.onResume()
    if (android.os.Build.VERSION.SDK_INT >= android.os.Build.VERSION_CODES.S) {
      try {
        val aspectRatio = android.util.Rational(16, 9)
        val params = android.app.PictureInPictureParams.Builder()
          .setAspectRatio(aspectRatio)
          .setAutoEnterEnabled(true)
          .build()
        setPictureInPictureParams(params)
      } catch (e: Exception) {}
    }
  }

  override fun onUserLeaveHint() {
    super.onUserLeaveHint()
    if (android.os.Build.VERSION.SDK_INT >= android.os.Build.VERSION_CODES.O) {
      try {
        val aspectRatio = android.util.Rational(16, 9)
        val builder = android.app.PictureInPictureParams.Builder()
          .setAspectRatio(aspectRatio)
        if (android.os.Build.VERSION.SDK_INT >= android.os.Build.VERSION_CODES.S) {
          builder.setAutoEnterEnabled(true)
        }
        enterPictureInPictureMode(builder.build())
      } catch (e: Exception) {}
    }
  }

  override fun onPictureInPictureModeChanged(isInPictureInPictureMode: Boolean, newConfig: android.content.res.Configuration) {
    super.onPictureInPictureModeChanged(isInPictureInPictureMode, newConfig)
    try {
      findWebViews(window.decorView.rootView).forEach { wv ->
        wv.post {
          wv.evaluateJavascript("(function(){ try { if (window.__onPipStateChanged) { window.__onPipStateChanged(\$isInPictureInPictureMode); } } catch(e){} })();", null)
        }
      }
    } catch (e: Exception) {}
  }

  private fun findWebViews(view: android.view.View): List<android.webkit.WebView> {
    val list = mutableListOf<android.webkit.WebView>()
    if (view is android.webkit.WebView) {
      list.add(view)
    } else if (view is android.view.ViewGroup) {
      for (i in 0 until view.childCount) {
        list.addAll(findWebViews(view.getChildAt(i)))
      }
    }
    return list
  }
`;

    const lastBraceIndex = contents.lastIndexOf('}');
    if (lastBraceIndex !== -1) {
      contents = contents.substring(0, lastBraceIndex) + pipTrigger + '\n}';
    }

    config.modResults.contents = contents;
    return config;
  });
}

module.exports = function withPiP(config) {
  config = withPipManifest(config);
  config = withPipMainActivity(config);
  return config;
};
