import ExpoModulesCore
import UIKit

internal struct Region: Equatable {
  let frame: CGRect
  let margins: UIEdgeInsets

  var dictionary: [String: Any] {
    return ["frame": frame.dictionary, "margins": margins.dictionary]
  }
}

/// Everything the system reserves on screen, in the key window's coordinates, which match the
/// root React Native view's.
internal struct Regions: Equatable {
  var occlusions: [Region] = []
  var divisions: [Region] = []
  var verticalBar: String?
  var safeArea: UIEdgeInsets = .zero
  /// Seconds UIKit animates this change over, or 0 when it applies at once. Left out of equality,
  /// since the same layout can arrive with or without an animation.
  var duration: Double = 0

  static func == (lhs: Regions, rhs: Regions) -> Bool {
    return lhs.occlusions == rhs.occlusions
      && lhs.divisions == rhs.divisions
      && lhs.verticalBar == rhs.verticalBar
      && lhs.safeArea == rhs.safeArea
  }

  var dictionary: [String: Any] {
    return [
      "occlusions": occlusions.map(\.dictionary),
      "divisions": divisions.map(\.dictionary),
      "verticalBar": verticalBar ?? NSNull(),
      "safeArea": safeArea.dictionary,
      "duration": duration,
    ]
  }
}

/// Watches the key window and reports whenever a reserved region, the vertical bar or the safe
/// area changes. UIKit posts no notification for reserved regions, so the observer re-reads them
/// whenever something that can move them happens: a layout or safe-area change of a probe view that
/// fills the window, a vertical bar trait change, or a hinge update. After each change a display
/// link keeps reading every frame until the regions hold still, which follows moves that UIKit
/// drives frame by frame, and then stops so an idle app pays nothing.
internal final class RegionsObserver: NSObject {
  static var isAvailable: Bool {
    // 9127.0.85 is the UIKit version in the iOS 27.1 SDK, the first with reserved regions. Checking
    // it lets the package still compile with older Xcode versions.
    #if canImport(UIKit, _version: 9127.0.85)
    if #available(iOS 27.1, *) {
      return true
    }
    #endif
    return false
  }

  /// Frames in a row without a change before the display link stops.
  private static let framesToSettle = 12

  var onChange: ((Regions) -> Void)?

  private let lock = NSLock()
  private var current = Regions()
  private var probe: ProbeView?
  private var stopObservingTraits: (() -> Void)?
  private var displayLink: CADisplayLink?
  private var stillFrames = 0

  /// The latest regions. `duration` is 0 here, since it only describes the change that was
  /// reported and would be stale for someone reading later.
  var regions: Regions {
    var regions = lock.withLock { current }
    regions.duration = 0
    return regions
  }

  @MainActor
  func attach() {
    guard let window = Utilities.keyWindow() else {
      return
    }
    if let probe, probe.window === window {
      refresh()
      return
    }
    detach()

    let probe = ProbeView(frame: window.bounds)
    probe.autoresizingMask = [.flexibleWidth, .flexibleHeight]
    probe.isUserInteractionEnabled = false
    probe.onChange = { [weak self] in
      self?.refresh()
    }
    window.insertSubview(probe, at: 0)
    self.probe = probe

    #if canImport(UIKit, _version: 9127.0.85)
    if #available(iOS 27.1, *) {
      let registration = window.registerForTraitChanges(
        UITraitCollection.systemTraitsAffectingVerticalBarEdge
      ) { [weak self] (_: UIWindow, _: UITraitCollection) in
        self?.refresh()
      }
      stopObservingTraits = { [weak window] in
        window?.unregisterForTraitChanges(registration)
      }
      // Folding moves the division without always resizing the window.
      probe.addInteraction(UIHingeInteraction { [weak self] _, _ in
        self?.refresh()
      })
    }
    #endif

    refresh()
  }

  @MainActor
  func detach() {
    stopFollowing()
    stopObservingTraits?()
    stopObservingTraits = nil
    probe?.removeFromSuperview()
    probe = nil
  }

  @MainActor
  private func refresh() {
    guard let window = probe?.window else {
      return
    }
    var next = read(window)
    next.duration = UIView.inheritedAnimationDuration
    if store(next) {
      startFollowing()
    }
  }

  /// Saves the regions and reports them when they changed. Returns whether they changed.
  private func store(_ next: Regions) -> Bool {
    let changed = lock.withLock {
      guard current != next else {
        return false
      }
      current = next
      return true
    }
    if changed {
      onChange?(next)
    }
    return changed
  }

  @MainActor
  private func startFollowing() {
    stillFrames = 0
    guard displayLink == nil else {
      return
    }
    let link = CADisplayLink(target: self, selector: #selector(follow))
    link.add(to: .main, forMode: .common)
    displayLink = link
  }

  @MainActor
  private func stopFollowing() {
    displayLink?.invalidate()
    displayLink = nil
  }

  @MainActor
  @objc
  private func follow() {
    guard let window = probe?.window else {
      stopFollowing()
      return
    }
    if store(read(window)) {
      stillFrames = 0
      return
    }
    stillFrames += 1
    if stillFrames >= Self.framesToSettle {
      stopFollowing()
    }
  }

  @MainActor
  private func read(_ window: UIWindow) -> Regions {
    var regions = Regions()
    regions.safeArea = window.safeAreaInsets
    #if canImport(UIKit, _version: 9127.0.85)
    if #available(iOS 27.1, *) {
      regions.occlusions = window.reservedRegions(kind: .occlusion).map(Region.init)
      regions.divisions = window.reservedRegions(kind: .division).map(Region.init)
      regions.verticalBar = side(of: window.traitCollection.verticalBarEdge, in: window)
    }
    #endif
    return regions
  }
}

#if canImport(UIKit, _version: 9127.0.85)
@available(iOS 27.1, *)
extension Region {
  init(_ region: UIView.ReservedRegion) {
    self.init(frame: region.frame, margins: region.margins)
  }
}

/// Frames are in left-to-right window coordinates, so the bar's side is resolved to left or right.
@available(iOS 27.1, *)
private func side(of edge: UIVerticalBarEdge, in window: UIWindow) -> String? {
  let rightToLeft = window.effectiveUserInterfaceLayoutDirection == .rightToLeft
  switch edge {
  case .leading:
    return rightToLeft ? "right" : "left"
  case .trailing:
    return rightToLeft ? "left" : "right"
  default:
    return nil
  }
}
#endif

/// An empty view that fills the window and calls back whenever UIKit lays it out or changes its
/// safe area, which is when the window's regions may have moved.
private final class ProbeView: UIView {
  var onChange: (() -> Void)?

  override func layoutSubviews() {
    super.layoutSubviews()
    onChange?()
  }

  override func safeAreaInsetsDidChange() {
    super.safeAreaInsetsDidChange()
    onChange?()
  }
}

private extension CGRect {
  var dictionary: [String: Double] {
    return [
      "x": Double(origin.x),
      "y": Double(origin.y),
      "width": Double(size.width),
      "height": Double(size.height),
    ]
  }
}

private extension UIEdgeInsets {
  var dictionary: [String: Double] {
    return [
      "top": Double(top),
      "left": Double(left),
      "bottom": Double(bottom),
      "right": Double(right),
    ]
  }
}
