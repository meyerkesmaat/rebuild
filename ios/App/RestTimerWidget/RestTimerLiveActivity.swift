import ActivityKit
import WidgetKit
import SwiftUI

/// The rest timer on the lock screen and in the Dynamic Island.
/// The countdown and bar are drawn by iOS from startedAt/endsAt, so they keep ticking while the app sleeps.
/// Black and white with green for progress, like the app.
private let signal = Color(red: 0x3c / 255, green: 0xcf / 255, blue: 0x7d / 255)

struct RestTimerLiveActivity: Widget {
    var body: some WidgetConfiguration {
        ActivityConfiguration(for: RestTimerAttributes.self) { context in
            LockScreenRest(state: context.state, over: context.isStale)
                .activityBackgroundTint(.black)
                .activitySystemActionForegroundColor(.white)
        } dynamicIsland: { context in
            DynamicIsland {
                DynamicIslandExpandedRegion(.leading) {
                    Label("Rest", systemImage: "timer").font(.subheadline.weight(.semibold)).foregroundStyle(.white.opacity(0.7))
                }
                DynamicIslandExpandedRegion(.trailing) {
                    Countdown(state: context.state, over: context.isStale).font(.title2.weight(.bold)).foregroundStyle(signal)
                }
                DynamicIslandExpandedRegion(.bottom) {
                    VStack(alignment: .leading, spacing: 6) {
                        Text(context.state.next.isEmpty ? context.state.exercise : context.state.next)
                            .font(.subheadline.weight(.semibold)).lineLimit(1)
                        RestBar(state: context.state)
                    }
                }
            } compactLeading: {
                Image(systemName: "timer").foregroundStyle(signal)
            } compactTrailing: {
                Countdown(state: context.state, over: context.isStale).frame(maxWidth: 46).foregroundStyle(signal)
            } minimal: {
                Image(systemName: "timer").foregroundStyle(signal)
            }
            .keylineTint(signal)
        }
    }
}

private struct Countdown: View {
    let state: RestTimerAttributes.ContentState
    let over: Bool
    var body: some View {
        if over || state.endsAt <= Date() {
            Text("Go").monospacedDigit()
        } else {
            Text(timerInterval: state.startedAt...state.endsAt, countsDown: true).monospacedDigit().multilineTextAlignment(.trailing)
        }
    }
}

private struct RestBar: View {
    let state: RestTimerAttributes.ContentState
    var body: some View {
        ProgressView(timerInterval: state.startedAt...max(state.endsAt, state.startedAt.addingTimeInterval(1)), countsDown: true, label: { EmptyView() }, currentValueLabel: { EmptyView() })
            .tint(signal)
    }
}

private struct LockScreenRest: View {
    let state: RestTimerAttributes.ContentState
    let over: Bool
    var body: some View {
        VStack(alignment: .leading, spacing: 10) {
            HStack(alignment: .center) {
                VStack(alignment: .leading, spacing: 2) {
                    Text(over ? "REST OVER" : "REST").font(.caption.weight(.bold)).foregroundStyle(over ? signal : .white.opacity(0.6))
                    Text(state.exercise).font(.headline).foregroundStyle(.white).lineLimit(1)
                    if !state.next.isEmpty {
                        Text(state.next).font(.subheadline).foregroundStyle(.white.opacity(0.7)).lineLimit(1)
                    }
                }
                Spacer(minLength: 8)
                Countdown(state: state, over: over)
                    .font(.system(size: 40, weight: .bold, design: .rounded))
                    .foregroundStyle(over ? signal : .white)
                    .frame(maxWidth: 130, alignment: .trailing)
            }
            if !over { RestBar(state: state) }
        }
        .padding(16)
    }
}
