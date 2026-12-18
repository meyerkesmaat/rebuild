import WidgetKit
import SwiftUI

/// Entry point of the RestTimerWidget extension. It only contains the lock-screen rest timer (no home-screen widgets).
@main
struct RestTimerWidgetBundle: WidgetBundle {
    var body: some Widget {
        RestTimerLiveActivity()
    }
}
