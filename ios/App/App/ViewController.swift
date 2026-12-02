import UIKit
import Capacitor

/// The app's main screen. Capacitor turns off the iOS rubber-band bounce by default; we turn it back on
/// so scrolling feels like a native iPhone app.
class ViewController: CAPBridgeViewController {
    override func capacitorDidLoad() {
        super.capacitorDidLoad()
        guard let scrollView = webView?.scrollView else { return }
        scrollView.bounces = true
        scrollView.alwaysBounceVertical = true
        scrollView.alwaysBounceHorizontal = false
        scrollView.decelerationRate = .normal
    }
}
