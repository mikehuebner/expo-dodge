package expo.modules.dodge

import android.app.Activity
import android.content.Context
import android.graphics.Rect
import android.os.Handler
import android.os.Looper
import android.util.Log
import android.view.View
import android.view.ViewGroup
import android.view.WindowInsets
import androidx.annotation.MainThread
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsAnimationCompat
import androidx.core.view.WindowInsetsCompat
import androidx.window.layout.FoldingFeature
import androidx.window.layout.WindowInfoTracker
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Job
import kotlinx.coroutines.flow.catch
import kotlinx.coroutines.launch

/**
 * Watches the activity's window and reports whenever the safe area, a display cutout, a side
 * navigation bar or a fold moves. The safe area, the cutouts and the bars come from the window
 * insets, which a probe view in the decor view receives; folds come from Jetpack WindowManager. All
 * work happens on the main thread.
 */
internal class RegionsObserver {
  // Set from the module thread, called on the main thread.
  @Volatile
  var onChange: ((Regions) -> Unit)? = null

  @Volatile
  private var current = Regions()
  private var probe: ProbeView? = null
  private var foldsJob: Job? = null
  /** Separating folds in window pixels, as Jetpack WindowManager last reported them. */
  private var folds: List<Rect> = emptyList()
  private val handler = Handler(Looper.getMainLooper())
  private var flushScheduled = false
  /** The longest system bar animation that started since the last read. */
  private var pendingDuration = 0.0
  private val flushRunnable = Runnable { flush() }

  /** The latest regions. `duration` is 0 here, since it only describes the change that was reported. */
  val regions: Regions
    get() = current.copy(duration = 0.0)

  @MainThread
  fun attach(activity: Activity, scope: CoroutineScope) {
    val decor = activity.window.decorView as? ViewGroup ?: return
    val existing = probe
    if (existing != null && existing.parent === decor) {
      flush()
      return
    }
    detach()

    val probe = ProbeView(activity) { refresh() }
    ViewCompat.setWindowInsetsAnimationCallback(probe, BarAnimationCallback())
    // First, so it receives the insets before the content view can consume them, which stops
    // dispatch to later siblings before Android 11.
    decor.addView(probe, 0, ViewGroup.LayoutParams(0, 0))
    this.probe = probe

    foldsJob = scope.launch {
      WindowInfoTracker.getOrCreate(activity)
        .windowLayoutInfo(activity)
        // An uncaught error here would reach the main thread's handler and crash the app. Without
        // fold updates the regions still carry the safe area and the cutouts.
        .catch { error -> Log.w(TAG, "Fold updates stopped.", error) }
        .collect { info ->
          folds = info.displayFeatures
            .filterIsInstance<FoldingFeature>()
            .filter { it.isSeparating }
            .map { it.bounds }
          refresh()
        }
    }

    // Read at once, so the regions are there for the first `getRegions` call.
    flush()
  }

  @MainThread
  fun detach() {
    handler.removeCallbacks(flushRunnable)
    flushScheduled = false
    pendingDuration = 0.0
    foldsJob?.cancel()
    foldsJob = null
    folds = emptyList()
    probe?.let { probe ->
      ViewCompat.setWindowInsetsAnimationCallback(probe, null)
      (probe.parent as? ViewGroup)?.removeView(probe)
    }
    probe = null
  }

  /**
   * Schedules a read once the current message finishes. Insets, layout and an animation's start
   * arrive in separate callbacks of one traversal, so reading after it reports where they land.
   */
  @MainThread
  private fun refresh() {
    if (flushScheduled) {
      return
    }
    flushScheduled = true
    handler.post(flushRunnable)
  }

  @MainThread
  private fun flush() {
    handler.removeCallbacks(flushRunnable)
    flushScheduled = false
    val duration = pendingDuration
    pendingDuration = 0.0
    val probe = probe ?: return
    val insets = ViewCompat.getRootWindowInsets(probe) ?: return
    val window = probe.rootView
    val next = read(insets, window.width, window.height, probe.resources.displayMetrics.density)
      .copy(duration = duration)
    if (next.sameLayout(current)) {
      return
    }
    current = next
    onChange?.invoke(next)
  }

  private fun read(insets: WindowInsetsCompat, width: Int, height: Int, density: Float): Regions {
    val safe = insets.getInsets(SAFE_AREA_TYPES)
    val cutouts = insets.displayCutout?.boundingRects.orEmpty()
    // A navigation bar on a side, as three-button navigation sits in landscape, runs the window's
    // full height and covers content like a cutout. Gesture navigation and a bottom bar leave the
    // sides free, so they report nothing here.
    val nav = insets.getInsets(WindowInsetsCompat.Type.navigationBars())
    val sideBars = listOfNotNull(
      if (nav.left > 0) Rect(0, 0, nav.left, height) else null,
      if (nav.right > 0) Rect(width - nav.right, 0, width, height) else null
    )
    return Regions(
      occlusions = (cutouts + sideBars).map { Region(it.toFrame(density)) },
      divisions = folds.map { Region(it.toFrame(density)) },
      safeArea = Edges(
        top = (safe.top / density).toDouble(),
        left = (safe.left / density).toDouble(),
        bottom = (safe.bottom / density).toDouble(),
        right = (safe.right / density).toDouble()
      )
    )
  }

  /**
   * Gives a report the duration of the system bar animation behind it. `onStart` runs once the
   * window is laid out with the insets the animation ends at, which is what gets reported.
   */
  private inner class BarAnimationCallback :
    WindowInsetsAnimationCompat.Callback(DISPATCH_MODE_CONTINUE_ON_SUBTREE) {
    override fun onStart(
      animation: WindowInsetsAnimationCompat,
      bounds: WindowInsetsAnimationCompat.BoundsCompat
    ): WindowInsetsAnimationCompat.BoundsCompat {
      if (animation.typeMask and SAFE_AREA_TYPES != 0) {
        pendingDuration = maxOf(pendingDuration, animation.durationMillis / 1000.0)
        refresh()
      }
      return bounds
    }

    override fun onProgress(
      insets: WindowInsetsCompat,
      runningAnimations: MutableList<WindowInsetsAnimationCompat>
    ): WindowInsetsCompat = insets
  }

  private companion object {
    const val TAG = "ExpoDodge"
    val SAFE_AREA_TYPES = WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout()
  }
}

/**
 * An empty view in the decor view that calls back when the window's insets or size change, which
 * is when the regions may have moved. It is 0×0 and invisible, so it never draws or takes touches.
 */
private class ProbeView(context: Context, private val onChange: () -> Unit) : View(context) {
  init {
    visibility = INVISIBLE
    importantForAccessibility = IMPORTANT_FOR_ACCESSIBILITY_NO
  }

  override fun onApplyWindowInsets(insets: WindowInsets): WindowInsets {
    onChange()
    return insets
  }

  override fun onAttachedToWindow() {
    super.onAttachedToWindow()
    rootView.addOnLayoutChangeListener(layoutListener)
  }

  override fun onDetachedFromWindow() {
    rootView.removeOnLayoutChangeListener(layoutListener)
    super.onDetachedFromWindow()
  }

  // The decor view is laid out often; only a new size can move the regions.
  private val layoutListener =
    View.OnLayoutChangeListener { _, left, top, right, bottom, oldLeft, oldTop, oldRight, oldBottom ->
      if (right - left != oldRight - oldLeft || bottom - top != oldBottom - oldTop) {
        onChange()
      }
    }
}

private fun Rect.toFrame(density: Float) = Frame(
  x = (left / density).toDouble(),
  y = (top / density).toDouble(),
  width = (width() / density).toDouble(),
  height = (height() / density).toDouble()
)
