Pod::Spec.new do |s|
  s.name = 'OfflineTranslation'
  s.version = '0.1.0'
  s.summary = 'On-device English to Simplified Chinese translation'
  s.description = s.summary
  s.license = { :type => 'MIT' }
  s.author = 'Wendyadjn'
  s.homepage = 'https://github.com/Wendyadjn/bilingual-reader'
  s.source = { :git => s.homepage }
  s.platforms = { :ios => '16.4' }
  s.swift_version = '5.9'
  s.static_framework = true
  s.source_files = '**/*.swift'
  s.dependency 'ExpoModulesCore'
  s.dependency 'GoogleMLKit/Translate', '9.0.0'
  s.pod_target_xcconfig = { 'DEFINES_MODULE' => 'YES' }
end
