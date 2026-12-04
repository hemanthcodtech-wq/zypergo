const { withAndroidManifest, withMainApplication, withDangerousMod } = require('@expo/config-plugins');
const fs = require('fs');
const path = require('path');

// 1. AndroidManifest: Add Service & ensure PiP is removed
function withOverlayManifest(config) {
  return withAndroidManifest(config, async (config) => {
    const androidManifest = config.modResults;
    const mainApplication = androidManifest.manifest.application[0];

    // Ensure permissions
    if (!androidManifest.manifest['uses-permission']) {
      androidManifest.manifest['uses-permission'] = [];
    }
    const perms = androidManifest.manifest['uses-permission'];
    [
      'android.permission.SYSTEM_ALERT_WINDOW',
      'android.permission.FOREGROUND_SERVICE',
      'android.permission.FOREGROUND_SERVICE_LOCATION',
      'android.permission.FOREGROUND_SERVICE_DATA_SYNC'
    ].forEach((permName) => {
      if (!perms.some(p => p.$ && p.$['android:name'] === permName)) {
        perms.push({ $: { 'android:name': permName } });
      }
    });

    // Register Service inside <application>
    if (!mainApplication.service) {
      mainApplication.service = [];
    }

    const serviceName = '.FloatingOverlayService';
    const existing = mainApplication.service.find(
      s => s.$ && (s.$['android:name'] === serviceName || s.$['android:name'] === 'com.zypergo.captain.FloatingOverlayService')
    );

    if (!existing) {
      mainApplication.service.push({
        $: {
          'android:name': serviceName,
          'android:enabled': 'true',
          'android:exported': 'false',
          'android:foregroundServiceType': 'location|dataSync'
        }
      });
    }

    // Ensure NO supportsPictureInPicture on any activity
    if (Array.isArray(mainApplication.activity)) {
      mainApplication.activity.forEach((act) => {
        if (act.$ && act.$['android:supportsPictureInPicture']) {
          delete act.$['android:supportsPictureInPicture'];
        }
      });
    }

    return config;
  });
}

// 2. MainApplication: Register FloatingOverlayPackage
function withOverlayMainApplication(config) {
  return withMainApplication(config, async (config) => {
    let contents = config.modResults.contents;
    const packageName = config.android?.package || 'com.zypergo.captain';

    if (!contents.includes('FloatingOverlayPackage')) {
      // 1. Import
      const importStatement = `import ${packageName}.FloatingOverlayPackage\n`;
      if (!contents.includes(importStatement)) {
        const pkgIdx = contents.indexOf('package ');
        if (pkgIdx !== -1) {
          const endLine = contents.indexOf('\n', pkgIdx);
          contents = contents.slice(0, endLine + 1) + importStatement + contents.slice(endLine + 1);
        }
      }

      // 2. Add to PackageList(this).packages.apply { ... }
      if (contents.includes('PackageList(this).packages.apply {')) {
        contents = contents.replace(
          'PackageList(this).packages.apply {',
          'PackageList(this).packages.apply {\n              add(FloatingOverlayPackage())'
        );
      } else if (contents.includes('PackageList(this).packages')) {
        contents = contents.replace(
          'PackageList(this).packages',
          'PackageList(this).packages.apply {\n              add(FloatingOverlayPackage())\n            }'
        );
      }
    }

    config.modResults.contents = contents;
    return config;
  });
}

// 3. Kotlin Source Files: Package, Module, Service
function withOverlayKotlinFiles(config) {
  return withDangerousMod(config, [
    'android',
    async (config) => {
      const projectRoot = config.modRequest.platformProjectRoot;
      const packageName = config.android?.package || 'com.zypergo.captain';
      const packagePath = packageName.replace(/\./g, '/');
      const targetDir = path.join(projectRoot, 'app', 'src', 'main', 'java', packagePath);

      fs.mkdirSync(targetDir, { recursive: true });

      // =========================================================================
      // A) FloatingOverlayPackage.kt
      // =========================================================================
      const packageKtContent = `package ${packageName}

import android.view.View
import com.facebook.react.ReactPackage
import com.facebook.react.bridge.NativeModule
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.uimanager.ReactShadowNode
import com.facebook.react.uimanager.ViewManager

class FloatingOverlayPackage : ReactPackage {
    override fun createNativeModules(reactContext: ReactApplicationContext): List<NativeModule> {
        return listOf(FloatingOverlayModule(reactContext))
    }

    override fun createViewManagers(reactContext: ReactApplicationContext): List<ViewManager<View, ReactShadowNode<*>>> {
        return emptyList()
    }
}
`;
      fs.writeFileSync(path.join(targetDir, 'FloatingOverlayPackage.kt'), packageKtContent, 'utf8');

      // =========================================================================
      // B) FloatingOverlayModule.kt
      // =========================================================================
      const moduleKtContent = `package ${packageName}

import android.content.Intent
import android.net.Uri
import android.os.Build
import android.provider.Settings
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod

class FloatingOverlayModule(private val reactContext: ReactApplicationContext) :
    ReactContextBaseJavaModule(reactContext) {

    override fun getName(): String {
        return "FloatingOverlay"
    }

    @ReactMethod
    fun hasPermission(promise: Promise) {
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                promise.resolve(Settings.canDrawOverlays(reactContext))
            } else {
                promise.resolve(true)
            }
        } catch (e: Exception) {
            promise.reject("ERR_PERMISSION_CHECK", e.message, e)
        }
    }

    @ReactMethod
    fun requestPermission(promise: Promise) {
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                if (!Settings.canDrawOverlays(reactContext)) {
                    val intent = Intent(
                        Settings.ACTION_MANAGE_OVERLAY_PERMISSION,
                        Uri.parse("package:" + reactContext.packageName)
                    ).apply {
                        flags = Intent.FLAG_ACTIVITY_NEW_TASK
                    }
                    reactContext.startActivity(intent)
                    promise.resolve(false)
                } else {
                    promise.resolve(true)
                }
            } else {
                promise.resolve(true)
            }
        } catch (e: Exception) {
            promise.reject("ERR_PERMISSION_REQUEST", e.message, e)
        }
    }

    @ReactMethod
    fun show(orderJson: String, promise: Promise) {
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M && !Settings.canDrawOverlays(reactContext)) {
                promise.reject("ERR_NO_PERMISSION", "SYSTEM_ALERT_WINDOW permission is not granted")
                return
            }

            val intent = Intent(reactContext, FloatingOverlayService::class.java).apply {
                putExtra("orderJson", orderJson)
                action = FloatingOverlayService.ACTION_SHOW
            }

            try {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                    reactContext.startForegroundService(intent)
                } else {
                    reactContext.startService(intent)
                }
            } catch (fgEx: Exception) {
                reactContext.startService(intent)
            }
            promise.resolve(true)
        } catch (e: Exception) {
            promise.reject("ERR_SHOW_OVERLAY", e.message, e)
        }
    }

    @ReactMethod
    fun update(orderJson: String, promise: Promise) {
        try {
            val intent = Intent(reactContext, FloatingOverlayService::class.java).apply {
                putExtra("orderJson", orderJson)
                action = FloatingOverlayService.ACTION_UPDATE
            }
            reactContext.startService(intent)
            promise.resolve(true)
        } catch (e: Exception) {
            promise.reject("ERR_UPDATE_OVERLAY", e.message, e)
        }
    }

    @ReactMethod
    fun hide(promise: Promise) {
        try {
            val intent = Intent(reactContext, FloatingOverlayService::class.java).apply {
                action = FloatingOverlayService.ACTION_HIDE
            }
            reactContext.stopService(intent)
            promise.resolve(true)
        } catch (e: Exception) {
            promise.reject("ERR_HIDE_OVERLAY", e.message, e)
        }
    }
}
`;
      fs.writeFileSync(path.join(targetDir, 'FloatingOverlayModule.kt'), moduleKtContent, 'utf8');

      // =========================================================================
      // C) FloatingOverlayService.kt (Pure View-Based System Alert Window Overlay)
      // =========================================================================
      const serviceKtContent = `package ${packageName}

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.graphics.Color
import android.graphics.PixelFormat
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.net.Uri
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.text.TextUtils
import android.util.TypedValue
import android.view.Gravity
import android.view.MotionEvent
import android.view.View
import android.view.WindowManager
import android.widget.LinearLayout
import android.widget.TextView
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL
import kotlin.math.hypot

class FloatingOverlayService : Service() {

    companion object {
        const val ACTION_SHOW = "ACTION_SHOW"
        const val ACTION_UPDATE = "ACTION_UPDATE"
        const val ACTION_HIDE = "ACTION_HIDE"
        const val CHANNEL_ID = "captain_floating_overlay"
        const val NOTIFICATION_ID = 9021
    }

    private var windowManager: WindowManager? = null
    private var overlayView: LinearLayout? = null
    private var windowParams: WindowManager.LayoutParams? = null

    // UI View References
    private var pulseDot: View? = null
    private var titleText: TextView? = null
    private var subStatusText: TextView? = null
    private var actionButton: TextView? = null
    private val mainHandler = Handler(Looper.getMainLooper())

    // Order State
    private var currentOrderId = ""
    private var currentOrderNumber = ""
    private var currentCustomerName = ""
    private var currentEtaMins = "2"
    private var currentDistanceKm = "0.8"
    private var currentStatus = "enroute" // 'enroute' | 'arrived'
    private var apiBaseUrl = "https://zypergo.com"

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onCreate() {
        super.onCreate()
        windowManager = getSystemService(Context.WINDOW_SERVICE) as WindowManager
        createNotificationChannel()
        startForeground(NOTIFICATION_ID, buildForegroundNotification())
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        if (intent == null) return START_NOT_STICKY

        when (intent.action) {
            ACTION_HIDE -> {
                removeOverlayView()
                stopSelf()
                return START_NOT_STICKY
            }
            ACTION_SHOW, ACTION_UPDATE -> {
                val orderJson = intent.getStringExtra("orderJson")
                if (!orderJson.isNullOrEmpty()) {
                    parseOrderJson(orderJson)
                }
                showOrUpdateOverlay()
            }
            else -> {
                val orderJson = intent.getStringExtra("orderJson")
                if (!orderJson.isNullOrEmpty()) {
                    parseOrderJson(orderJson)
                }
                showOrUpdateOverlay()
            }
        }
        return START_STICKY
    }

    private fun parseOrderJson(jsonStr: String) {
        try {
            val json = JSONObject(jsonStr)
            currentOrderId = json.optString("orderId", json.optString("id", currentOrderId))
            currentOrderNumber = json.optString("orderNumber", currentOrderNumber)
            if (currentOrderNumber.isEmpty() && currentOrderId.isNotEmpty()) {
                currentOrderNumber = currentOrderId.takeLast(5)
            }
            currentCustomerName = json.optString("customerName", json.optString("name", "Customer"))
            currentEtaMins = json.optString("etaMins", json.optString("eta", "2"))
            currentDistanceKm = json.optString("distanceKm", json.optString("distance", "0.8"))
            val status = json.optString("status", currentStatus).lowercase()
            if (status.contains("arrived") || status.contains("reached")) {
                currentStatus = "arrived"
            } else {
                currentStatus = "enroute"
            }
            val base = json.optString("apiBaseUrl", "")
            if (base.isNotEmpty()) {
                apiBaseUrl = base
            }
        } catch (e: Exception) {
            e.printStackTrace()
        }
    }

    private fun showOrUpdateOverlay() {
        if (overlayView == null) {
            createOverlayView()
        } else {
            updateOverlayUI()
        }
    }

    private fun createOverlayView() {
        if (windowManager == null) return

        val layoutType = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY
        } else {
            @Suppress("DEPRECATION")
            WindowManager.LayoutParams.TYPE_PHONE
        }

        windowParams = WindowManager.LayoutParams(
            dpToPx(266),
            WindowManager.LayoutParams.WRAP_CONTENT,
            layoutType,
            WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS,
            PixelFormat.TRANSLUCENT
        ).apply {
            gravity = Gravity.BOTTOM or Gravity.END
            x = dpToPx(12)
            y = dpToPx(96)
        }

        // Root Container: Dark Glassmorphic Card
        val root = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dpToPx(14), dpToPx(12), dpToPx(14), dpToPx(12))
            elevation = dpToPx(14).toFloat()

            // Background with 18dp rounded corners & 1.5dp border
            background = GradientDrawable().apply {
                shape = GradientDrawable.RECTANGLE
                cornerRadius = dpToPx(18).toFloat()
                setColor(Color.parseColor("#EA0F172A")) // Dark Slate Glassmorphic
                setStroke(dpToPx(1.5f), Color.parseColor("#0052CC")) // ZyperGo Royal Blue Border
            }
        }

        // =====================================================================
        // TOP ROW: Status Dot + "Captain App" + "• LIVE GPS" + "✕" Close
        // =====================================================================
        val topRow = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            layoutParams = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                LinearLayout.LayoutParams.WRAP_CONTENT
            )
        }

        // Pulsing Status Dot
        val dot = View(this).apply {
            layoutParams = LinearLayout.LayoutParams(dpToPx(9), dpToPx(9)).apply {
                marginEnd = dpToPx(6)
            }
            background = GradientDrawable().apply {
                shape = GradientDrawable.OVAL
                setColor(Color.parseColor("#FF6B00")) // ZyperGo Orange when en-route, Green when arrived
            }
        }
        pulseDot = dot
        topRow.addView(dot)

        // Title: "Captain App"
        val title = TextView(this).apply {
            text = "Captain App"
            setTextColor(Color.WHITE)
            textSize = 12.5f
            typeface = Typeface.DEFAULT_BOLD
            layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f)
        }
        topRow.addView(title)

        // Tag: "• LIVE GPS"
        val liveGpsTag = TextView(this).apply {
            text = "• LIVE GPS"
            setTextColor(Color.parseColor("#FF8A00"))
            textSize = 9.5f
            typeface = Typeface.DEFAULT_BOLD
            setPadding(dpToPx(6), dpToPx(2), dpToPx(6), dpToPx(2))
            background = GradientDrawable().apply {
                shape = GradientDrawable.RECTANGLE
                cornerRadius = dpToPx(6).toFloat()
                setColor(Color.parseColor("#25FF6B00"))
            }
        }
        topRow.addView(liveGpsTag)

        // Close Button "✕"
        val closeBtn = TextView(this).apply {
            text = "✕"
            setTextColor(Color.parseColor("#94A3B8"))
            textSize = 13.5f
            typeface = Typeface.DEFAULT_BOLD
            setPadding(dpToPx(8), dpToPx(2), dpToPx(2), dpToPx(2))
            setOnClickListener {
                removeOverlayView()
                stopSelf()
            }
        }
        topRow.addView(closeBtn)

        root.addView(topRow)

        // =====================================================================
        // HORIZONTAL DIVIDER
        // =====================================================================
        val divider = View(this).apply {
            layoutParams = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                dpToPx(1)
            ).apply {
                topMargin = dpToPx(8)
                bottomMargin = dpToPx(8)
            }
            setBackgroundColor(Color.parseColor("#1FFFFFFF"))
        }
        root.addView(divider)

        // =====================================================================
        // BOTTOM ROW: Customer info & Status | Action Button (ARRIVED)
        // =====================================================================
        val bottomRow = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            layoutParams = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                LinearLayout.LayoutParams.WRAP_CONTENT
            )
        }

        // Left Section: Clickable to bring app to foreground
        val leftSection = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f).apply {
                marginEnd = dpToPx(8)
            }
            setOnClickListener {
                bringAppToForeground()
            }
        }

        // Line 1: Customer Name – #Order
        val orderTitle = TextView(this).apply {
            text = formatOrderTitle()
            setTextColor(Color.WHITE)
            textSize = 12f
            typeface = Typeface.DEFAULT_BOLD
            maxLines = 1
            ellipsize = TextUtils.TruncateAt.END
        }
        titleText = orderTitle
        leftSection.addView(orderTitle)

        // Line 2: Status Line (Enroute / Arrived)
        val statusSub = TextView(this).apply {
            textSize = 10f
            typeface = Typeface.DEFAULT
            setPadding(0, dpToPx(1), 0, 0)
        }
        subStatusText = statusSub
        leftSection.addView(statusSub)

        bottomRow.addView(leftSection)

        // Right Section: Pill Action Button ("ARRIVED" ➔ "✓ REACHED")
        val btn = TextView(this).apply {
            textSize = 11f
            typeface = Typeface.DEFAULT_BOLD
            gravity = Gravity.CENTER
            setPadding(dpToPx(13), dpToPx(7), dpToPx(13), dpToPx(7))
            setOnClickListener {
                handleActionButtonClick()
            }
        }
        actionButton = btn
        bottomRow.addView(btn)

        root.addView(bottomRow)

        // =====================================================================
        // DRAG TO REPOSITION LOGIC
        // =====================================================================
        var initialX = 0
        var initialY = 0
        var initialTouchX = 0f
        var initialTouchY = 0f
        var isDragging = false

        root.setOnTouchListener { _, event ->
            val params = windowParams ?: return@setOnTouchListener false
            when (event.action) {
                MotionEvent.ACTION_DOWN -> {
                    initialX = params.x
                    initialY = params.y
                    initialTouchX = event.rawX
                    initialTouchY = event.rawY
                    isDragging = false
                    true
                }
                MotionEvent.ACTION_MOVE -> {
                    val dx = (event.rawX - initialTouchX).toInt()
                    val dy = (event.rawY - initialTouchY).toInt()
                    if (hypot(dx.toDouble(), dy.toDouble()) > dpToPx(6)) {
                        isDragging = true
                    }
                    if (isDragging) {
                        // Gravity is BOTTOM | END, so moving left increases x, moving up increases y
                        params.x = initialX - dx
                        params.y = initialY - dy
                        try {
                            windowManager?.updateViewLayout(overlayView, params)
                        } catch (e: Exception) {}
                    }
                    true
                }
                MotionEvent.ACTION_UP -> {
                    if (!isDragging) {
                        // Click on card body brings app to foreground
                        bringAppToForeground()
                    }
                    true
                }
                else -> false
            }
        }

        overlayView = root
        updateOverlayUI()

        try {
            windowManager?.addView(overlayView, windowParams)
        } catch (e: Exception) {
            e.printStackTrace()
        }
    }

    private fun updateOverlayUI() {
        mainHandler.post {
            titleText?.text = formatOrderTitle()

            if (currentStatus == "arrived") {
                // Arrived State
                pulseDot?.background = GradientDrawable().apply {
                    shape = GradientDrawable.OVAL
                    setColor(Color.parseColor("#22C55E"))
                }
                subStatusText?.apply {
                    text = "✓ Arrived at Location\\n• Awaiting Customer"
                    setTextColor(Color.parseColor("#4ADE80"))
                }
                actionButton?.apply {
                    text = "✓ REACHED"
                    setTextColor(Color.WHITE)
                    background = GradientDrawable().apply {
                        shape = GradientDrawable.RECTANGLE
                        cornerRadius = dpToPx(20).toFloat()
                        setColor(Color.parseColor("#16A34A")) // Green
                    }
                }
            } else {
                // En-Route State
                pulseDot?.background = GradientDrawable().apply {
                    shape = GradientDrawable.OVAL
                    setColor(Color.parseColor("#FF6B00"))
                }
                subStatusText?.apply {
                    text = "Arriving Soon\\nETA $currentEtaMins mins away | $currentDistanceKm km"
                    setTextColor(Color.parseColor("#FDBA74"))
                }
                actionButton?.apply {
                    text = "ARRIVED"
                    setTextColor(Color.WHITE)
                    background = GradientDrawable().apply {
                        shape = GradientDrawable.RECTANGLE
                        cornerRadius = dpToPx(20).toFloat()
                        setColor(Color.parseColor("#FF6B00")) // ZyperGo Brand Orange
                    }
                }
            }
        }
    }

    private fun handleActionButtonClick() {
        if (currentStatus == "enroute") {
            // 1. Immediately toggle UI to Arrived
            currentStatus = "arrived"
            updateOverlayUI()

            // 2. Fire background HTTP request to update order status
            val orderId = currentOrderId
            val base = apiBaseUrl
            Thread {
                try {
                    // Try rider endpoint
                    postStatusUpdate("$base/api/rider/jobs/$orderId/update-status", "Arrived at Pickup")
                    // Also try order status endpoint
                    patchStatusUpdate("$base/api/orders/$orderId/status", "arrived")
                } catch (e: Exception) {
                    e.printStackTrace()
                }
            }.start()
        } else {
            // Already arrived, tapping button brings app to foreground for OTP verification
            bringAppToForeground()
        }
    }

    private fun postStatusUpdate(targetUrl: String, statusVal: String) {
        try {
            val url = URL(targetUrl)
            val conn = url.openConnection() as HttpURLConnection
            conn.requestMethod = "POST"
            conn.setRequestProperty("Content-Type", "application/json; utf-8")
            conn.setRequestProperty("Accept", "application/json")
            conn.doOutput = true
            conn.connectTimeout = 6000
            conn.readTimeout = 6000
            val body = "{\\"status\\": \\"$statusVal\\"}"
            conn.outputStream.use { os ->
                os.write(body.toByteArray(Charsets.UTF_8))
            }
            conn.responseCode
            conn.disconnect()
        } catch (e: Exception) {}
    }

    private fun patchStatusUpdate(targetUrl: String, statusVal: String) {
        try {
            val url = URL(targetUrl)
            val conn = url.openConnection() as HttpURLConnection
            conn.requestMethod = "POST"
            conn.setRequestProperty("X-HTTP-Method-Override", "PATCH")
            conn.setRequestProperty("Content-Type", "application/json; utf-8")
            conn.setRequestProperty("Accept", "application/json")
            conn.doOutput = true
            conn.connectTimeout = 6000
            conn.readTimeout = 6000
            val body = "{\\"status\\": \\"$statusVal\\"}"
            conn.outputStream.use { os ->
                os.write(body.toByteArray(Charsets.UTF_8))
            }
            conn.responseCode
            conn.disconnect()
        } catch (e: Exception) {}
    }

    private fun bringAppToForeground() {
        try {
            val launchIntent = packageManager.getLaunchIntentForPackage(packageName)?.apply {
                flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_RESET_TASK_IF_NEEDED
            }
            if (launchIntent != null) {
                startActivity(launchIntent)
            }
        } catch (e: Exception) {
            e.printStackTrace()
        }
    }

    private fun formatOrderTitle(): String {
        val name = if (currentCustomerName.isNotEmpty()) currentCustomerName else "Customer"
        val num = if (currentOrderNumber.isNotEmpty()) currentOrderNumber else currentOrderId.takeLast(5)
        return if (num.isNotEmpty()) "$name – #$num" else name
    }

    private fun removeOverlayView() {
        if (overlayView != null) {
            try {
                windowManager?.removeView(overlayView)
            } catch (e: Exception) {}
            overlayView = null
        }
    }

    private fun dpToPx(dp: Float): Int {
        return TypedValue.applyDimension(
            TypedValue.COMPLEX_UNIT_DIP,
            dp,
            resources.displayMetrics
        ).toInt()
    }

    private fun dpToPx(dp: Int): Int = dpToPx(dp.toFloat())

    private fun createNotificationChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val channel = NotificationChannel(
                CHANNEL_ID,
                "Captain Floating Overlay",
                NotificationManager.IMPORTANCE_LOW
            ).apply {
                description = "Maintains active delivery floating widget over Google Maps"
                setShowBadge(false)
            }
            val manager = getSystemService(NotificationManager::class.java)
            manager?.createNotificationChannel(channel)
        }
    }

    private fun buildForegroundNotification(): Notification {
        val launchIntent = packageManager.getLaunchIntentForPackage(packageName)
        val pendingIntent = if (launchIntent != null) {
            val flags = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT
            } else {
                PendingIntent.FLAG_UPDATE_CURRENT
            }
            PendingIntent.getActivity(this, 0, launchIntent, flags)
        } else null

        val builder = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            Notification.Builder(this, CHANNEL_ID)
        } else {
            @Suppress("DEPRECATION")
            Notification.Builder(this)
        }

        return builder
            .setContentTitle("ZyperGo Captain • Active Delivery")
            .setContentText("Floating widget active • Tap to open Captain App")
            .setSmallIcon(android.R.drawable.ic_menu_directions)
            .setContentIntent(pendingIntent)
            .build()
    }

    override fun onDestroy() {
        super.onDestroy()
        removeOverlayView()
    }
}
`;
      fs.writeFileSync(path.join(targetDir, 'FloatingOverlayService.kt'), serviceKtContent, 'utf8');

      console.log(`✅ Generated native Kotlin files in ${targetDir}`);
      return config;
    }
  ]);
}

module.exports = function withFloatingOverlay(config) {
  config = withOverlayManifest(config);
  config = withOverlayMainApplication(config);
  config = withOverlayKotlinFiles(config);
  return config;
};
