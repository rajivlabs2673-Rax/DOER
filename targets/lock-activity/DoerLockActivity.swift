import ActivityKit
import SwiftUI
import WidgetKit

@main
struct DoerWidgets: WidgetBundle {
  var body: some Widget {
    DoerLockActivityWidget()
  }
}

/// The lock countdown on the Lock Screen and in the Dynamic Island, drawn like the app's
/// dot-matrix clock. iOS ticks the countdown and the progress bar itself, so they stay
/// exact with no updates from the app.
struct DoerLockActivityWidget: Widget {
  var body: some WidgetConfiguration {
    ActivityConfiguration(for: DoerLockAttributes.self) { context in
      LockScreenView(state: context.state, over: context.isStale || context.state.endsAt <= Date())
        .activityBackgroundTint(Color(white: 0.07))
        .activitySystemActionForegroundColor(Color.white)
    } dynamicIsland: { context in
      let state = context.state
      let over = context.isStale || state.endsAt <= Date()
      return DynamicIsland {
        DynamicIslandExpandedRegion(.leading) {
          Image("Wordmark")
            .resizable()
            .scaledToFit()
            .frame(height: 15)
            .padding(.leading, 6)
            .padding(.top, 4)
        }
        DynamicIslandExpandedRegion(.trailing) {
          StatusBadge(over: over)
            .padding(.trailing, 6)
            .padding(.top, 2)
        }
        DynamicIslandExpandedRegion(.bottom) {
          VStack(alignment: .leading, spacing: 10) {
            if over {
              DoneText(size: 26)
            } else {
              DotCountdown(state: state, size: 44)
              LockProgress(state: state)
              Text("Unlocks at \(state.endsAt, style: .time)")
                .font(.system(size: 13, weight: .medium))
                .foregroundColor(Palette.muted)
            }
          }
          .padding(.horizontal, 6)
          .padding(.top, 4)
        }
      } compactLeading: {
        Image(systemName: over ? "lock.open.fill" : "lock.fill")
          .foregroundColor(over ? Palette.green : Palette.red)
      } compactTrailing: {
        if over {
          Text("Done").font(.system(size: 14, weight: .semibold)).foregroundColor(Palette.green)
        } else {
          Text(timerInterval: state.startedAt...state.endsAt, countsDown: true)
            .monospacedDigit()
            .font(.system(size: 14, weight: .semibold))
            .multilineTextAlignment(.trailing)
            .frame(width: 62)
        }
      } minimal: {
        Image(systemName: over ? "lock.open.fill" : "lock.fill")
          .foregroundColor(over ? Palette.green : Palette.red)
      }
      .keylineTint(Palette.red)
    }
  }
}

private enum Palette {
  static let red = Color(red: 1, green: 0.27, blue: 0.23)
  static let green = Color(red: 0.19, green: 0.82, blue: 0.35)
  static let muted = Color(white: 0.56)
  static let dotOff = Color(white: 0.17)
  static let track = Color(white: 0.17)
}

private struct LockScreenView: View {
  let state: DoerLockAttributes.ContentState
  let over: Bool

  var body: some View {
    VStack(alignment: .leading, spacing: 12) {
      HStack(alignment: .center) {
        Image("Wordmark")
          .resizable()
          .scaledToFit()
          .frame(height: 18)
        Spacer()
        StatusBadge(over: over)
      }
      if over {
        DoneText(size: 30)
      } else {
        DotCountdown(state: state, size: 60)
        LockProgress(state: state)
        HStack {
          Text("Unlocks at \(state.endsAt, style: .time)")
          Spacer()
          Text("Stay with it.")
        }
        .font(.system(size: 13, weight: .medium))
        .foregroundColor(Palette.muted)
      }
    }
    .padding(18)
    .background(CardSurface())
  }
}

/// Gives the card depth on any wallpaper, black included: a soft top-to-bottom gradient,
/// a lit top edge fading down the sides, and a faint glow from the top.
private struct CardSurface: View {
  var body: some View {
    ZStack {
      LinearGradient(
        colors: [Color(white: 0.15), Color(white: 0.08), Color(white: 0.05)],
        startPoint: .top,
        endPoint: .bottom
      )
      RadialGradient(
        colors: [Color.white.opacity(0.07), Color.clear],
        center: .top,
        startRadius: 0,
        endRadius: 220
      )
      ContainerRelativeShape()
        .strokeBorder(
          LinearGradient(
            colors: [Color.white.opacity(0.34), Color.white.opacity(0.10), Color.white.opacity(0.04), Color.white.opacity(0.10)],
            startPoint: .top,
            endPoint: .bottom
          ),
          lineWidth: 1.2
        )
    }
  }
}

/// "LOCKED" with a red dot, like the badge in the app.
private struct StatusBadge: View {
  let over: Bool

  var body: some View {
    HStack(spacing: 6) {
      Circle()
        .fill(over ? Palette.green : Palette.red)
        .frame(width: 6, height: 6)
      Text(over ? "UNLOCKED" : "LOCKED")
        .font(.system(size: 11, weight: .semibold))
        .kerning(0.6)
        .foregroundColor(.white)
    }
    .padding(.horizontal, 9)
    .padding(.vertical, 5)
    .background(
      Capsule().fill(over ? Color(red: 0.07, green: 0.16, blue: 0.09) : Color(red: 0.16, green: 0.08, blue: 0.07))
    )
    .overlay(
      Capsule().stroke(over ? Color(red: 0.11, green: 0.33, blue: 0.16) : Color(red: 0.35, green: 0.12, blue: 0.11), lineWidth: 1)
    )
  }
}

/// The app's dot-matrix clock: lit dots (DOERDots) over the dim 5×7 grid (DOERDotsGrid).
/// Both fonts are made by scripts/make-dot-fonts.py from the app's own glyphs; each lit dot
/// has a shadow trimmed into its lower right, so the shading always sits on the right dots.
private struct DotCountdown: View {
  let state: DoerLockAttributes.ContentState
  let size: CGFloat

  var body: some View {
    let range = state.startedAt...state.endsAt
    ZStack(alignment: .leading) {
      // Unlit grid, as on the app's clock.
      Text(timerInterval: range, countsDown: true)
        .font(.custom("DOERDotsGrid-Regular", size: size))
        .foregroundColor(Palette.dotOff)
      // Lit dots: bright at the top, a little darker below, with a soft glow, so they look raised.
      Text(timerInterval: range, countsDown: true)
        .font(.custom("DOERDots-Regular", size: size))
        .foregroundStyle(
          LinearGradient(
            colors: [Color(white: 0.97), Color(white: 0.82), Color(white: 0.66)],
            startPoint: .top,
            endPoint: .bottom
          )
        )
        .shadow(color: Color.white.opacity(0.22), radius: 5)
    }
    .multilineTextAlignment(.leading)
    .lineLimit(1)
    .frame(maxWidth: .infinity, alignment: .leading)
    .accessibilityElement(children: .ignore)
    .accessibilityLabel(Text("Time left until DOER unlocks"))
  }
}

private struct LockProgress: View {
  let state: DoerLockAttributes.ContentState

  var body: some View {
    ProgressView(timerInterval: state.startedAt...state.endsAt, countsDown: false) {
      EmptyView()
    } currentValueLabel: {
      EmptyView()
    }
    .progressViewStyle(.linear)
    .tint(.white)
  }
}

private struct DoneText: View {
  let size: CGFloat

  var body: some View {
    VStack(alignment: .leading, spacing: 4) {
      Text("Unlocked")
        .font(.system(size: size, weight: .bold))
        .foregroundColor(.white)
      Text("Your lock is over. Well done.")
        .font(.system(size: 14, weight: .medium))
        .foregroundColor(Palette.muted)
    }
    .frame(maxWidth: .infinity, alignment: .leading)
  }
}
