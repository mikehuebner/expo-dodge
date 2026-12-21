import ExpoModulesCore
import ExpoModulesWorklets

/// Worklets that run on the UI runtime with every region change. `dispatch` runs on the main
/// thread, which runs the UI runtime, so the worklets see a change in the same frame UIKit makes it.
internal final class WorkletListeners {
  private let lock = NSLock()
  private var nextId = 0
  private var listeners: [Int: Worklet] = [:]

  func add(_ worklet: Worklet) -> Int {
    return lock.withLock {
      nextId += 1
      listeners[nextId] = worklet
      return nextId
    }
  }

  func remove(_ id: Int) {
    lock.withLock {
      listeners[id] = nil
    }
  }

  func removeAll() {
    lock.withLock {
      listeners.removeAll()
    }
  }

  func dispatch(_ regions: Regions, appContext: AppContext?) {
    let worklets = lock.withLock { Array(listeners.values) }
    invoke(worklets, with: regions, appContext: appContext)
  }

  func dispatch(_ id: Int, with regions: Regions, appContext: AppContext?) {
    guard let worklet = lock.withLock({ listeners[id] }) else {
      return
    }
    invoke([worklet], with: regions, appContext: appContext)
  }

  private func invoke(_ worklets: [Worklet], with regions: Regions, appContext: AppContext?) {
    dispatchPrecondition(condition: .onQueue(.main))
    guard !worklets.isEmpty else {
      return
    }
    guard let runtime = appContext?._uiRuntime as? WorkletRuntime else {
      #if DEBUG
      log.warn("ExpoDodge: the UI worklet runtime is not available, so region worklets will not run.")
      #endif
      return
    }
    let event = regions.dictionary
    for worklet in worklets {
      worklet.execute(on: runtime, arguments: [event])
    }
  }
}
