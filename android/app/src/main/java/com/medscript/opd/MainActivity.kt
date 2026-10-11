package com.medscript.opd

import android.annotation.SuppressLint
import android.app.Activity
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Bundle
import android.view.LayoutInflater
import android.view.View
import android.webkit.*
import android.widget.Button
import android.widget.ProgressBar
import android.widget.ScrollView
import android.widget.TextView
import android.widget.Toast
import androidx.activity.OnBackPressedCallback
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AlertDialog
import androidx.appcompat.app.AppCompatActivity
import androidx.swiperefreshlayout.widget.SwipeRefreshLayout
import com.google.android.material.floatingactionbutton.FloatingActionButton
import com.google.android.material.textfield.TextInputEditText

class MainActivity : AppCompatActivity() {

    private lateinit var webView: WebView
    private lateinit var swipeRefreshLayout: SwipeRefreshLayout
    private lateinit var progressBar: ProgressBar
    private lateinit var errorScrollView: ScrollView
    private lateinit var tvAttemptedUrl: TextView
    private lateinit var btnConnectWifi1: Button
    private lateinit var btnConnectWifi2: Button
    private lateinit var btnConnectMdns: Button
    private lateinit var btnRetry: Button
    private lateinit var btnChangeServer: Button
    private lateinit var fabSettings: FloatingActionButton

    private var fileUploadCallback: ValueCallback<Array<Uri>>? = null

    private val fileChooserLauncher = registerForActivityResult(
        ActivityResultContracts.StartActivityForResult()
    ) { result ->
        if (result.resultCode == Activity.RESULT_OK) {
            val data: Intent? = result.data
            val results = WebChromeClient.FileChooserParams.parseResult(result.resultCode, data)
            fileUploadCallback?.onReceiveValue(results)
        } else {
            fileUploadCallback?.onReceiveValue(null)
        }
        fileUploadCallback = null
    }

    companion object {
        private const val PREFS_NAME = "MedScriptPrefs"
        private const val KEY_SERVER_URL = "server_url"
        const val IP_WIFI_1 = "https://10.133.236.54:3000"
        const val IP_WIFI_2 = "https://10.133.236.175:3000"
        const val IP_MDNS = "https://nitin-thinkcentre-m920q.local:3000"
        private const val DEFAULT_SERVER_URL = IP_WIFI_1
    }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_main)

        webView = findViewById(R.id.webView)
        swipeRefreshLayout = findViewById(R.id.swipeRefreshLayout)
        progressBar = findViewById(R.id.progressBar)
        errorScrollView = findViewById(R.id.errorScrollView)
        tvAttemptedUrl = findViewById(R.id.tvAttemptedUrl)
        btnConnectWifi1 = findViewById(R.id.btnConnectWifi1)
        btnConnectWifi2 = findViewById(R.id.btnConnectWifi2)
        btnConnectMdns = findViewById(R.id.btnConnectMdns)
        btnRetry = findViewById(R.id.btnRetry)
        btnChangeServer = findViewById(R.id.btnChangeServer)
        fabSettings = findViewById(R.id.fabSettings)

        setupWebView()
        setupSwipeRefresh()
        setupBackNavigation()

        btnRetry.setOnClickListener {
            loadUrl(getServerUrl())
        }

        btnConnectWifi1.setOnClickListener {
            setServerUrl(IP_WIFI_1)
        }

        btnConnectWifi2.setOnClickListener {
            setServerUrl(IP_WIFI_2)
        }

        btnConnectMdns.setOnClickListener {
            setServerUrl(IP_MDNS)
        }

        btnChangeServer.setOnClickListener {
            showServerConfigDialog()
        }

        fabSettings.setOnClickListener {
            showServerConfigDialog()
        }

        val serverUrl = getServerUrl()
        loadUrl(serverUrl)
    }

    @SuppressLint("SetJavaScriptEnabled")
    private fun setupWebView() {
        val settings = webView.settings
        settings.javaScriptEnabled = true
        settings.domStorageEnabled = true
        settings.databaseEnabled = true
        settings.allowFileAccess = false
        settings.allowContentAccess = false
        settings.useWideViewPort = true
        settings.loadWithOverviewMode = true
        settings.cacheMode = WebSettings.LOAD_DEFAULT
        settings.mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW

        val cookieManager = CookieManager.getInstance()
        cookieManager.setAcceptCookie(true)
        cookieManager.setAcceptThirdPartyCookies(webView, false)

        webView.webViewClient = object : WebViewClient() {
            override fun shouldOverrideUrlLoading(view: WebView?, request: WebResourceRequest?): Boolean {
                val url = request?.url?.toString() ?: return false
                val currentServer = getServerUrl()

                // Keep same-origin and verified clinic LAN routes inside WebView
                val uri = try { Uri.parse(url) } catch (_: Exception) { null }
                val isClinicLanHost = uri?.host?.let { host ->
                    host == "localhost" ||
                    host == "127.0.0.1" ||
                    host.startsWith("10.") ||
                    host.startsWith("192.168.") ||
                    host.endsWith(".local")
                } ?: false

                return if (
                    url.startsWith(currentServer) ||
                    (uri?.scheme == "https" && isClinicLanHost)
                ) {
                    false
                } else {
                    // External links open in default browser
                    try {
                        val intent = Intent(Intent.ACTION_VIEW, Uri.parse(url))
                        startActivity(intent)
                    } catch (e: Exception) {
                        e.printStackTrace()
                    }
                    true
                }
            }

            override fun onReceivedError(
                view: WebView?,
                request: WebResourceRequest?,
                error: WebResourceError?
            ) {
                if (request?.isForMainFrame == true) {
                    showErrorState(request.url.toString(), error?.description?.toString())
                }
            }

            @Deprecated("Deprecated in Java")
            override fun onReceivedError(
                view: WebView?,
                errorCode: Int,
                description: String?,
                failingUrl: String?
            ) {
                showErrorState(failingUrl, description)
            }

            override fun onPageFinished(view: WebView?, url: String?) {
                super.onPageFinished(view, url)
                swipeRefreshLayout.isRefreshing = false
                progressBar.visibility = View.GONE
            }
        }

        webView.webChromeClient = object : WebChromeClient() {
            override fun onProgressChanged(view: WebView?, newProgress: Int) {
                super.onProgressChanged(view, newProgress)
                if (newProgress < 100) {
                    progressBar.visibility = View.VISIBLE
                    progressBar.progress = newProgress
                } else {
                    progressBar.visibility = View.GONE
                }
            }

            override fun onShowFileChooser(
                webView: WebView?,
                filePathCallback: ValueCallback<Array<Uri>>?,
                fileChooserParams: FileChooserParams?
            ): Boolean {
                fileUploadCallback?.onReceiveValue(null)
                fileUploadCallback = filePathCallback

                val intent = fileChooserParams?.createIntent() ?: Intent(Intent.ACTION_GET_CONTENT).apply {
                    type = "*/*"
                    addCategory(Intent.CATEGORY_OPENABLE)
                }

                return try {
                    fileChooserLauncher.launch(intent)
                    true
                } catch (e: Exception) {
                    fileUploadCallback = null
                    false
                }
            }
        }
    }

    private fun showErrorState(failedUrl: String?, details: String?) {
        swipeRefreshLayout.isRefreshing = false
        swipeRefreshLayout.visibility = View.GONE
        errorScrollView.visibility = View.VISIBLE
        val displayUrl = failedUrl ?: getServerUrl()
        val reason = details ?: "Unable to connect"
        tvAttemptedUrl.text = "Attempted: $displayUrl\nStatus: $reason"
    }

    private fun setupSwipeRefresh() {
        swipeRefreshLayout.setColorSchemeResources(R.color.accent, R.color.primary)
        swipeRefreshLayout.setOnRefreshListener {
            webView.reload()
        }
    }

    private fun setupBackNavigation() {
        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                if (webView.canGoBack()) {
                    webView.goBack()
                } else {
                    isEnabled = false
                    onBackPressedDispatcher.onBackPressed()
                }
            }
        })
    }

    private fun getServerUrl(): String {
        val prefs = getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        val saved = prefs.getString(KEY_SERVER_URL, null)
        // Automatically migrate stale 192.168.1.100 default to actual host Wi-Fi IP
        if (saved == null || saved == "http://192.168.1.100:3000") {
            prefs.edit().putString(KEY_SERVER_URL, DEFAULT_SERVER_URL).apply()
            return DEFAULT_SERVER_URL
        }
        return saved
    }

    private fun setServerUrl(url: String) {
        val trimmed = if (!url.startsWith("http://") && !url.startsWith("https://")) {
            "http://$url"
        } else {
            url
        }
        val prefs = getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        prefs.edit().putString(KEY_SERVER_URL, trimmed).apply()
        Toast.makeText(this, "Connecting to $trimmed...", Toast.LENGTH_SHORT).show()
        loadUrl(trimmed)
    }

    private fun loadUrl(url: String) {
        errorScrollView.visibility = View.GONE
        swipeRefreshLayout.visibility = View.VISIBLE
        webView.visibility = View.VISIBLE
        webView.loadUrl(url)
    }

    private fun showServerConfigDialog() {
        val dialogView = LayoutInflater.from(this).inflate(R.layout.dialog_server_url, null)
        val etUrl = dialogView.findViewById<TextInputEditText>(R.id.etServerUrl)
        val btnPresetIp1 = dialogView.findViewById<Button>(R.id.btnPresetIp1)
        val btnPresetIp2 = dialogView.findViewById<Button>(R.id.btnPresetIp2)
        val btnPresetMdns = dialogView.findViewById<Button>(R.id.btnPresetMdns)

        etUrl.setText(getServerUrl())

        btnPresetIp1.setOnClickListener {
            etUrl.setText(IP_WIFI_1)
        }
        btnPresetIp2.setOnClickListener {
            etUrl.setText(IP_WIFI_2)
        }
        btnPresetMdns.setOnClickListener {
            etUrl.setText(IP_MDNS)
        }

        AlertDialog.Builder(this)
            .setTitle(R.string.server_url_title)
            .setView(dialogView)
            .setPositiveButton(R.string.save) { _, _ ->
                val newUrl = etUrl.text?.toString()?.trim()
                if (!newUrl.isNullOrEmpty()) {
                    setServerUrl(newUrl)
                }
            }
            .setNegativeButton(R.string.cancel, null)
            .show()
    }
}
