import ActivityKit
import Foundation

/// What the lock-screen rest timer (Live Activity) shows. This file belongs to BOTH targets:
/// the app (App) and the widget extension (RestTimerWidget), so they agree on the data.
@available(iOS 16.2, *)
struct RestTimerAttributes: ActivityAttributes {
    struct ContentState: Codable, Hashable {
        /// When rest started and ends; the countdown and progress bar tick by themselves from these.
        var startedAt: Date
        var endsAt: Date
        /// The exercise you just did, e.g. "Lat pulldown, neutral grip".
        var exercise: String
        /// What's next, e.g. "Set 2 · 65 kg × 10" or "Next: Row machine". May be empty.
        var next: String
    }
}
