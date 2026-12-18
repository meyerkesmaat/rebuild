import UIKit
import WebKit
import Capacitor

/// The app's main screen.
/// - Capacitor turns off the iOS rubber-band bounce by default; we turn it back on so scrolling feels native.
/// - The area you see when bouncing past the top or bottom takes the page's theme color (light or dark),
///   which the web app keeps in its <meta name="theme-color"> tag.
class ViewController: CAPBridgeViewController {
    private var themeObserver: NSKeyValueObservation?

    override func capacitorDidLoad() {
        super.capacitorDidLoad()
        // Lock-screen rest timer (Live Activity), started from JS: src/lib/liveTimer.ts
        bridge?.registerPluginInstance(RestTimerPlugin())
        guard let webView = webView else { return }
        let scrollView = webView.scrollView
        scrollView.bounces = true
        scrollView.alwaysBounceVertical = true
        scrollView.alwaysBounceHorizontal = false
        scrollView.decelerationRate = .normal

        // Until the page sets its color: follow the phone's light/dark mode.
        apply(UIColor { $0.userInterfaceStyle == .dark ? .black : UIColor(red: 0xf4 / 255, green: 0xf4 / 255, blue: 0xf4 / 255, alpha: 1) })
        if #available(iOS 15.0, *) {
            themeObserver = webView.observe(\.themeColor, options: [.initial, .new]) { [weak self] wv, _ in
                if let color = wv.themeColor { self?.apply(color) }
            }
        }
    }

    private func apply(_ color: UIColor) {
        view.backgroundColor = color
        webView?.backgroundColor = color
        webView?.scrollView.backgroundColor = color
    }
}
