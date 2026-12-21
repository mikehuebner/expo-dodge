import ExpoModulesCore
import ExpoModulesWorklets

private let changeEvent = "change"

public final class ExpoDodgeModule: Module {
  private let observer = RegionsObserver()
  private let workletListeners = WorkletListeners()
  // JS starts and stops observing on the module queue, while changes arrive on the main thread.
  private let listenersLock = NSLock()
  private var hasListeners = false

  public func definition() -> ModuleDefinition {
    Name("ExpoDodge")

    Constant("isAvailable") {
      return RegionsObserver.isAvailable
    }

    Events(changeEvent)

    Function("getRegions") { () -> [String: Any] in
      return observer.regions.dictionary
    }

    Function("addWorkletListener") { (worklet: Worklet) -> Int in
      let id = workletListeners.add(worklet)
      DispatchQueue.main.async { [workletListeners, observer, weak appContext] in
        workletListeners.dispatch(id, with: observer.regions, appContext: appContext)
      }
      return id
    }

    Function("removeWorkletListener") { (id: Int) in
      workletListeners.remove(id)
    }

    OnCreate {
      observer.onChange = { [weak self] regions in
        guard let self else {
          return
        }
        self.workletListeners.dispatch(regions, appContext: self.appContext)
        if self.listenersLock.withLock({ self.hasListeners }) {
          self.sendEvent(changeEvent, regions.dictionary)
        }
      }
      Task { @MainActor in
        observer.attach()
      }
    }

    // The key window may not exist yet when the module is created, and a scene reconnect replaces it.
    OnAppBecomesActive {
      Task { @MainActor in
        observer.attach()
      }
    }

    OnDestroy {
      observer.onChange = nil
      workletListeners.removeAll()
      Task { @MainActor in
        observer.detach()
      }
    }

    OnStartObserving(changeEvent) {
      listenersLock.withLock { hasListeners = true }
    }

    OnStopObserving(changeEvent) {
      listenersLock.withLock { hasListeners = false }
    }
  }
}
