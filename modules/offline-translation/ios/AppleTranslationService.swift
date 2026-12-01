import ExpoModulesCore
import Foundation
import FoundationModels
import SwiftUI
import Translation
import UIKit

@available(iOS 26.4, *)
@MainActor
final class AppleTranslationService {
  private let source = Locale.Language(identifier: "en")
  private let target = Locale.Language(identifier: "zh-Hans")
  private var preparation: UIViewController?
  private var preparationID: UUID?

  private func intelligenceStatus() -> String {
    switch SystemLanguageModel.default.availability {
    case .available: return "可请求"
    case .unavailable(.appleIntelligenceNotEnabled): return "Apple Intelligence 未启用"
    case .unavailable(.deviceNotEligible): return "设备或地区不支持"
    case .unavailable(.modelNotReady): return "智能模型准备中"
    default: return "Apple Intelligence 不可用"
    }
  }

  func status() async -> [String: Any] {
    let basic = await LanguageAvailability(preferredStrategy: .lowLatency).status(from: source, to: target)
    let smart = await LanguageAvailability(preferredStrategy: .highFidelity).status(from: source, to: target)
    let intelligence = intelligenceStatus()
    return ["supported": true, "basicSupported": basic != .unsupported, "basicReady": basic == .installed,
            "smartAvailable": intelligence == "可请求" && smart != .unsupported,
            "smartReady": intelligence == "可请求" && smart == .installed,
            "smartStatus": smart == .unsupported ? "当前语言对不支持" : intelligence]
  }

  func prepare(presenter: UIViewController, promise: Promise) {
    guard preparation == nil else {
      promise.reject("APPLE_BUSY", "Apple 语言包正在准备。")
      return
    }
    let id = UUID()
    preparationID = id
    let host = UIHostingController(rootView: AppleModelPreparation { [weak self] error in
      guard let self, self.preparationID == id, let controller = self.preparation else { return }
      self.preparation = nil
      self.preparationID = nil
      controller.dismiss(animated: true) {
        if let error { promise.reject("APPLE_PREPARATION_FAILED", error.localizedDescription) }
        else { promise.resolve(nil) }
      }
    })
    host.isModalInPresentation = true
    preparation = host
    presenter.present(host, animated: true)
  }

  func translate(_ text: String, smart: Bool) async throws -> String {
    guard !text.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty, text.utf16.count <= 1000 else {
      throw failure("请输入 1–1000 字符的英语原文。")
    }
    if smart && intelligenceStatus() != "可请求" { throw failure(intelligenceStatus()) }
    let available = await LanguageAvailability(preferredStrategy: smart ? .highFidelity : .lowLatency).status(from: source, to: target)
    guard available == .installed else { throw failure("请先准备 Apple 语言包。") }
    // Installed-only sessions cannot download models during the offline test.
    let session = TranslationSession(installedSource: source, target: target, preferredStrategy: smart ? .highFidelity : .lowLatency)
    let response = try await session.translate(text)
    guard let simplified = response.targetText.applyingTransform(StringTransform("Traditional-Simplified"), reverse: false),
      !simplified.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty else { throw failure("Apple 未返回有效译文。") }
    return simplified
  }

  private func failure(_ text: String) -> NSError { NSError(domain: "AppleTranslation", code: 1, userInfo: [NSLocalizedDescriptionKey: text]) }
}

@available(iOS 26.4, *)
private struct AppleModelPreparation: View {
  let completion: (Error?) -> Void
  var body: some View {
    VStack(spacing: 24) {
      Text("Apple 语言包").font(.title2)
      ProgressView()
      Button("取消") { completion(NSError(domain: "AppleTranslation", code: 2, userInfo: [NSLocalizedDescriptionKey: "已取消语言包准备。"])) }
    }
    .translationTask(TranslationSession.Configuration(source: Locale.Language(identifier: "en"), target: Locale.Language(identifier: "zh-Hans"), preferredStrategy: .lowLatency)) { session in
      do {
        try await session.prepareTranslation()
        guard await session.isReady else {
          completion(NSError(domain: "AppleTranslation", code: 3, userInfo: [NSLocalizedDescriptionKey: "语言包尚未就绪，请等待下载完成后重试。"]))
          return
        }
        completion(nil)
      } catch { completion(error) }
    }
  }
}
