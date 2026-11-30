import ExpoModulesCore
import Foundation
import MLKitTranslate

public class OfflineTranslationModule: Module {
  private lazy var translator = Translator.translator(
    options: TranslatorOptions(sourceLanguage: .english, targetLanguage: .chinese)
  )
  private var translating = false

  private func modelReady() -> Bool {
    // English is built into ML Kit; only the Chinese language model is downloaded.
    ModelManager.modelManager().downloadedTranslateModels.contains { $0.language == .chinese }
  }

  public func definition() -> ModuleDefinition {
    Name("OfflineTranslation")

    AsyncFunction("isReady") { () -> Bool in
      self.modelReady()
    }.runOnQueue(.main)

    AsyncFunction("prepareModel") { (promise: Promise) in
      let conditions = ModelDownloadConditions(allowsCellularAccess: false, allowsBackgroundDownloading: true)
      self.translator.downloadModelIfNeeded(with: conditions) { error in
        if let error {
          promise.reject("MODEL_DOWNLOAD_FAILED", "语言包下载失败，请连接 Wi-Fi 后重试。\(error.localizedDescription)")
        } else if self.modelReady() {
          promise.resolve(nil)
        } else {
          promise.reject("MODEL_NOT_READY", "语言包尚未就绪，请重试。")
        }
      }
    }.runOnQueue(.main)

    AsyncFunction("translateText") { (text: String, promise: Promise) in
      guard !text.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty, text.utf16.count <= 1000 else {
        promise.reject("INVALID_TEXT", "翻译文本为空或超过长度限制。")
        return
      }
      guard self.modelReady() else {
        promise.reject("MODEL_NOT_READY", "请先下载语言包。")
        return
      }
      guard !self.translating else {
        promise.reject("TRANSLATION_BUSY", "正在翻译，请稍后重试。")
        return
      }
      self.translating = true
      // Translation never downloads a model; model preparation is a separate user action.
      self.translator.translate(text) { result, error in
        defer { self.translating = false }
        if let error {
          promise.reject("TRANSLATION_FAILED", "本地翻译失败，请重试。\(error.localizedDescription)")
        } else if let result,
          let simplified = result.applyingTransform(StringTransform("Traditional-Simplified"), reverse: false),
          !simplified.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty {
          promise.resolve(simplified)
        } else {
          promise.reject("EMPTY_TRANSLATION", "未生成有效译文，请重试。")
        }
      }
    }.runOnQueue(.main)
  }
}
