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
  /// Seconds until UIKit's animation of this change ends, or 0 when it applies at once. Left out of
  /// equality with `animation`, since the same layout can arrive with or without an animation.
  var duration: Double = 0
  var animation: RegionsAnimation?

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
      "animation": animation?.dictionary ?? NSNull(),
    ]
  }
}

/// The Core Animation timing animation UIKit moves a change with, for listeners to replay.
internal struct RegionsAnimation {
  /// On the `CACurrentMediaTime` clock, which Reanimated's frame timestamps share.
  let beginTime: CFTimeInterval
  let duration: CFTimeInterval
  /// Cubic Bézier control points x1, y1, x2, y2.
  let curve: [Double]

  var endTime: CFTimeInterval {
    return beginTime + duration
  }

  var dictionary: [String: Any] {
    return ["beginTime": beginTime, "duration": duration, "curve": curve]
  }

  /// Reads the longest plain timing animation on `layer`. Springs and animations with a changed
  /// speed, offset or repeat don't follow a single curve from `beginTime`, so they are skipped.
  init?(on layer: CALayer) {
    var longest: CABasicAnimation?
    for key in layer.animationKeys() ?? [] {
      guard let animation = layer.animation(forKey: key) as? CABasicAnimation,
        !(animation is CASpringAnimation),
        animation.speed == 1,
        animation.timeOffset == 0,
        animation.repeatCount == 0,
        !animation.autoreverses,
        animation.duration > (longest?.duration ?? 0)
      else {
        continue
      }
      longest = animation
    }
    guard let longest else {
      return nil
    }
    // Core Animation stamps the start when it commits the animation, so 0 means it starts now.
    beginTime =
      longest.beginTime > 0 ? layer.convertTime(longest.beginTime, to: nil) : CACurrentMediaTime()
    duration = longest.duration
    guard let timing = longest.timingFunction else {
      curve = [0, 0, 1, 1]
      return
    }
    var first = [Float](repeating: 0, count: 2)
    var second = [Float](repeating: 0, count: 2)
    timing.getControlPoint(at: 1, values: &first)
    timing.getControlPoint(at: 2, values: &second)
    curve = (first + second).map(Double.init)
  }
}

/// Watches the key window and reports whenever a reserved region, the vertical bar or the safe
/// area changes. A probe view fills the window and reads the reserved regions in
/// `updateConstraints()`, which UIKit runs again when they change. The observer also re-reads them on
/// a layout or safe-area change of the probe, a vertical bar trait change, a change of the window
/// scene's geometry, and a hinge update. After each change a display link keeps reading every frame
/// until the regions hold still, which follows moves that UIKit drives frame by frame, and then stops
/// so an idle app pays nothing.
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
  private var geometryObservation: NSKeyValueObservation?
  private var displayLink: CADisplayLink?
  private var stillFrames = 0
  /// Set while a read is scheduled for the end of the current run loop turn.
  private var flushObserver: CFRunLoopObserver?
  /// The longest animation any change in the current turn ran inside.
  private var pendingDuration: Double = 0
  /// The system animation of the last reported change, while it runs.
  private var running: (animation: RegionsAnimation?, endTime: CFTimeInterval)?

  /// The latest regions. `duration` and `animation` are cleared here, since they only describe the
  /// change that was reported and would be stale for someone reading later.
  var regions: Regions {
    var regions = lock.withLock { current }
    regions.duration = 0
    regions.animation = nil
    return regions
  }

  @MainActor
  func attach() {
    guard let window = Utilities.keyWindow() else {
      return
    }
    if let probe, probe.window === window {
      flush()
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

    // UIKit can move the regions just after it reports a turn or a fold, so these keep reading for a
    // few frames even if nothing changed yet.
    let follow: @MainActor () -> Void = { [weak self] in
      self?.refresh()
      self?.startFollowing()
    }
    // Turning from one landscape side straight to the other moves the camera across without changing
    // the window's size or safe area, so the probe never hears of it.
    geometryObservation = window.windowScene?.observe(\.effectiveGeometry) { _, _ in
      MainActor.assumeIsolated(follow)
    }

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
      probe.addInteraction(UIHingeInteraction { _, _ in follow() })
    }
    #endif

    // Read at once, so the regions are there for the first `getRegions` call.
    flush()
  }

  @MainActor
  func detach() {
    cancelFlush()
    stopFollowing()
    running = nil
    stopObservingTraits?()
    stopObservingTraits = nil
    geometryObservation = nil
    probe?.removeFromSuperview()
    probe = nil
  }

  /// Schedules a read for the end of the current run loop turn. UIKit moves the regions, the safe
  /// area and the vertical bar in separate callbacks of one turn, with half-updated values in
  /// between, such as the safe area on the new side while the bar still reports the old one.
  /// Reading once when the turn ends reports only where they land, with the longest animation any
  /// of those callbacks ran inside.
  @MainActor
  private func refresh() {
    pendingDuration = max(pendingDuration, UIView.inheritedAnimationDuration)
    guard flushObserver == nil else {
      return
    }
    // Ordered after Core Animation's commit (2000000), which runs layout and can move them again.
    let observer = CFRunLoopObserverCreateWithHandler(
      nil,
      CFRunLoopActivity.beforeWaiting.rawValue | CFRunLoopActivity.exit.rawValue,
      false,
      2_000_001
    ) { [weak self] _, _ in
      MainActor.assumeIsolated {
        self?.flush()
      }
    }
    CFRunLoopAddObserver(CFRunLoopGetMain(), observer, .commonModes)
    flushObserver = observer
  }

  @MainActor
  private func flush() {
    cancelFlush()
    let duration = pendingDuration
    pendingDuration = 0
    guard let window = probe?.window else {
      return
    }
    var next = read(window)
    if duration > 0 {
      let now = CACurrentMediaTime()
      // The probe fills the window, so UIKit animates it with the same animation as the change.
      let animation = probe.flatMap { RegionsAnimation(on: $0.layer) }
      let endTime = animation?.endTime ?? now + duration
      next.duration = max(endTime - now, 0)
      next.animation = animation
      if store(next) {
        running = (animation, endTime)
        startFollowing()
      }
      return
    }
    joinRunningAnimation(&next)
    if store(next) {
      startFollowing()
    }
  }

  /// Gives a change that lands while the last reported animation still runs the time left and the
  /// same animation. UIKit updates some regions a frame or two after the rest, and reporting those
  /// with no duration would make listeners cut the running animation short and jump.
  @MainActor
  private func joinRunningAnimation(_ regions: inout Regions) {
    guard let running else {
      return
    }
    let left = running.endTime - CACurrentMediaTime()
    guard left > 0 else {
      self.running = nil
      return
    }
    regions.duration = left
    regions.animation = running.animation
  }

  @MainActor
  private func cancelFlush() {
    if let flushObserver {
      CFRunLoopObserverInvalidate(flushObserver)
    }
    flushObserver = nil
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
    // A change this turn is read when the turn ends, with its animation's duration.
    guard flushObserver == nil else {
      return
    }
    var next = read(window)
    joinRunningAnimation(&next)
    if store(next) {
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

/// An empty view that fills the window and calls back whenever a reserved region changes, UIKit lays
/// it out or its safe area changes.
private final class ProbeView: UIView {
  var onChange: (() -> Void)?

  // Without this, UIKit skips `updateConstraints` in a window that has no constraints.
  override class var requiresConstraintBasedLayout: Bool {
    return true
  }

  override func updateConstraints() {
    #if canImport(UIKit, _version: 9127.0.85)
    if #available(iOS 27.1, *) {
      // UIKit tracks what is read here and runs this again once it changes. Layout isn't enough: it
      // can run just before the new regions are readable, as when a Live Activity returns after a fold.
      _ = reservedRegions(kind: .occlusion)
      _ = reservedRegions(kind: .division)
    }
    #endif
    super.updateConstraints()
    onChange?()
  }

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
