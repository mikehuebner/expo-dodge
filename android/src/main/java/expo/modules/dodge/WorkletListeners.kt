package expo.modules.dodge

import android.util.Log
import expo.modules.kotlin.jni.worklets.Worklet
import expo.modules.kotlin.runtime.WorkletRuntime

/**
 * Worklets that run on the UI runtime with every region change. Dispatch runs on the main thread,
 * which runs Reanimated's UI runtime, so the worklets see a change in the frame it happens.
 */
internal class WorkletListeners {
  private val listeners = mutableMapOf<Int, Worklet>()
  private var nextId = 0

  fun add(worklet: Worklet): Int = synchronized(this) {
    nextId += 1
    listeners[nextId] = worklet
    nextId
  }

  fun remove(id: Int) = synchronized(this) {
    listeners.remove(id)
  }

  fun removeAll() = synchronized(this) {
    listeners.clear()
  }

  /**
   * `runtime` is read only when there are worklets to run, so apps that never add one don't
   * create the UI worklet runtime.
   */
  fun dispatch(regions: Regions, runtime: () -> WorkletRuntime) {
    invoke(synchronized(this) { listeners.values.toList() }, regions, runtime)
  }

  fun dispatch(id: Int, regions: Regions, runtime: () -> WorkletRuntime) {
    val worklet = synchronized(this) { listeners[id] } ?: return
    invoke(listOf(worklet), regions, runtime)
  }

  private fun invoke(worklets: List<Worklet>, regions: Regions, runtime: () -> WorkletRuntime) {
    if (worklets.isEmpty()) {
      return
    }
    val uiRuntime = try {
      runtime()
    } catch (error: IllegalStateException) {
      // Thrown when Reanimated has not installed its UI runtime, for example during a reload.
      // Skipping the worklets keeps the app running; the next change reaches them once it's back.
      Log.w(TAG, "The UI worklet runtime is not available, so region worklets did not run.", error)
      return
    }
    val event = regions.toMap()
    for (worklet in worklets) {
      // A throwing worklet must not crash the app from the main thread or keep the others from
      // seeing the change.
      try {
        worklet.execute(uiRuntime, event)
      } catch (error: Exception) {
        Log.e(TAG, "A region worklet threw.", error)
      }
    }
  }

  private companion object {
    const val TAG = "ExpoDodge"
  }
}
