package expo.modules.dodge

/** A rectangle in dp, in the window's coordinates, which match the root React Native view's. */
internal data class Frame(val x: Double, val y: Double, val width: Double, val height: Double) {
  fun toMap(): Map<String, Any?> = mapOf("x" to x, "y" to y, "width" to width, "height" to height)
}

internal data class Edges(val top: Double, val left: Double, val bottom: Double, val right: Double) {
  fun toMap(): Map<String, Any?> = mapOf("top" to top, "left" to left, "bottom" to bottom, "right" to right)

  companion object {
    val zero = Edges(0.0, 0.0, 0.0, 0.0)
  }
}

/** Android suggests no spacing around cutouts or folds, so `margins` stays zero. */
internal data class Region(val frame: Frame, val margins: Edges = Edges.zero) {
  fun toMap(): Map<String, Any?> = mapOf("frame" to frame.toMap(), "margins" to margins.toMap())
}

/**
 * Everything the system reserves in the window. Android has no vertical status bar, so the bar is
 * always `null`. `duration` is seconds the system animates this change over, or 0.
 */
internal data class Regions(
  val occlusions: List<Region> = emptyList(),
  val divisions: List<Region> = emptyList(),
  val safeArea: Edges = Edges.zero,
  val duration: Double = 0.0
) {
  /** The same layout, whether or not it arrived with an animation. */
  fun sameLayout(other: Regions): Boolean = copy(duration = 0.0) == other.copy(duration = 0.0)

  fun toMap(): Map<String, Any?> = mapOf(
    "occlusions" to occlusions.map(Region::toMap),
    "divisions" to divisions.map(Region::toMap),
    "verticalBar" to null,
    "safeArea" to safeArea.toMap(),
    "duration" to duration,
    // Android's inset animations expose an interpolator object, not a curve to replay.
    "animation" to null
  )
}
