package expo.modules.dodge

import android.os.Handler
import android.os.Looper
import expo.modules.kotlin.jni.worklets.Worklet
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import kotlinx.coroutines.launch

private const val CHANGE_EVENT = "change"

class ExpoDodgeModule : Module() {
  private val observer = RegionsObserver()
  private val workletListeners = WorkletListeners()

  // JS starts and stops observing on the module thread, while changes arrive on the main thread.
  @Volatile
  private var hasListeners = false

  override fun definition() = ModuleDefinition {
    Name("ExpoDodge")

    // Android reports cutouts and folds on every version this module supports.
    Constant("isAvailable") { true }

    Events(CHANGE_EVENT)

    Function("getRegions") {
      observer.regions.toMap()
    }

    Function("addWorkletListener") { worklet: Worklet ->
      val id = workletListeners.add(worklet)
      appContext.mainQueue.launch {
        workletListeners.dispatch(id, observer.regions) { appContext.uiRuntime }
      }
      id
    }

    Function("removeWorkletListener") { id: Int ->
      workletListeners.remove(id)
    }

    OnCreate {
      observer.onChange = { regions ->
        workletListeners.dispatch(regions) { appContext.uiRuntime }
        if (hasListeners) {
          sendEvent(CHANGE_EVENT, regions.toMap())
        }
      }
      attach()
    }

    // The activity may not exist yet when the module is created, and can be recreated later.
    OnActivityEntersForeground {
      attach()
    }

    OnActivityDestroys {
      appContext.mainQueue.launch { observer.detach() }
    }

    OnDestroy {
      observer.onChange = null
      workletListeners.removeAll()
      // Not the app context's main queue, which is cancelled along with the module on a reload and
      // would leave the probe view in the activity.
      Handler(Looper.getMainLooper()).post { observer.detach() }
    }

    OnStartObserving(CHANGE_EVENT) {
      hasListeners = true
    }

    OnStopObserving(CHANGE_EVENT) {
      hasListeners = false
    }
  }

  private fun attach() {
    appContext.mainQueue.launch {
      val activity = appContext.currentActivity ?: return@launch
      observer.attach(activity, appContext.mainQueue)
    }
  }
}
