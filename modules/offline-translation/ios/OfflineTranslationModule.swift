import ExpoModulesCore
import Foundation

public class OfflineTranslationModule: Module {
  private var appleService: Any?

  @available(iOS 26.4, *)
  @MainActor
  private func apple() -> AppleTranslationService {
    if let service = appleService as? AppleTranslationService { return service }
    let service = AppleTranslationService()
    appleService = service
    return service
  }

  public func definition() -> ModuleDefinition {
    Name("OfflineTranslation")

    AsyncFunction("appleStatus") { (promise: Promise) in
      Task { @MainActor in
        if #available(iOS 26.4, *) { promise.resolve(await self.apple().status()) }
        else { promise.resolve(["supported": false, "basicSupported": false, "basicReady": false] as [String: Any]) }
      }
    }.runOnQueue(.main)

    AsyncFunction("prepareAppleModel") { (promise: Promise) in
      Task { @MainActor in
        guard #available(iOS 26.4, *) else { promise.reject("APPLE_UNAVAILABLE", "离线翻译需要 iOS 26.4 或更新版本。"); return }
        guard let presenter = appContext?.utilities?.currentViewController() else { promise.reject("APPLE_NO_VIEW", "请重新打开阅读器。"); return }
        self.apple().prepare(presenter: presenter, promise: promise)
      }
    }.runOnQueue(.main)

    AsyncFunction("translateAppleText") { (text: String, promise: Promise) in
      Task { @MainActor in
        guard #available(iOS 26.4, *) else { promise.reject("APPLE_UNAVAILABLE", "离线翻译需要 iOS 26.4 或更新版本。"); return }
        do { promise.resolve(try await self.apple().translate(text)) }
        catch { promise.reject("APPLE_TRANSLATION_FAILED", error.localizedDescription) }
      }
    }.runOnQueue(.main)

  }
}
