import Foundation
import Capacitor
import ActivityKit

/// Lets the web app start, update and end the lock-screen rest timer (a Live Activity).
/// JS: registerPlugin("RestTimer") in src/lib/liveTimer.ts. Registered in ViewController.capacitorDidLoad.
@objc(RestTimerPlugin)
public class RestTimerPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "RestTimerPlugin"
    public let jsName = "RestTimer"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "start", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "end", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "available", returnType: CAPPluginReturnPromise)
    ]

    /// Whether Live Activities can be shown (iOS 16.2+ and allowed in Settings).
    @objc func available(_ call: CAPPluginCall) {
        if #available(iOS 16.2, *) { call.resolve(["value": ActivityAuthorizationInfo().areActivitiesEnabled]) }
        else { call.resolve(["value": false]) }
    }

    /// Starts the timer, or updates the running one (e.g. after +30s). Times are milliseconds since 1970, like Date.now().
    @objc func start(_ call: CAPPluginCall) {
        guard #available(iOS 16.2, *) else { call.resolve(); return }
        guard let endsAt = call.getDouble("endsAt") else { call.reject("endsAt is missing"); return }
        let startedAt = call.getDouble("startedAt") ?? Date().timeIntervalSince1970 * 1000
        let state = RestTimerAttributes.ContentState(
            startedAt: Date(timeIntervalSince1970: startedAt / 1000),
            endsAt: Date(timeIntervalSince1970: endsAt / 1000),
            exercise: call.getString("exercise") ?? "",
            next: call.getString("next") ?? "")
        // After endsAt the activity is "stale": the widget then shows "Rest over".
        let content = ActivityContent(state: state, staleDate: state.endsAt)
        Task {
            let running = Activity<RestTimerAttributes>.activities
            if let current = running.first {
                await current.update(content)
                for extra in running.dropFirst() { await extra.end(nil, dismissalPolicy: .immediate) }
                call.resolve()
                return
            }
            do {
                _ = try Activity.request(attributes: RestTimerAttributes(), content: content, pushType: nil)
                call.resolve()
            } catch {
                call.reject(error.localizedDescription)
            }
        }
    }

    /// Removes the timer from the lock screen.
    @objc func end(_ call: CAPPluginCall) {
        guard #available(iOS 16.2, *) else { call.resolve(); return }
        Task {
            for activity in Activity<RestTimerAttributes>.activities { await activity.end(nil, dismissalPolicy: .immediate) }
            call.resolve()
        }
    }
}
