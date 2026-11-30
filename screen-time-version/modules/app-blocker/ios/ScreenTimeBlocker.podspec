Pod::Spec.new do |s|
  s.name           = 'ScreenTimeBlocker'
  s.version        = '1.0.0'
  s.summary        = 'Blocks apps using Apple Screen Time APIs'
  s.description    = 'FamilyControls + ManagedSettings bridge for React Native'
  s.author         = ''
  s.homepage       = 'https://docs.expo.dev/modules/'
  s.platforms      = {
    :ios => '16.4'
  }
  s.source         = { git: '' }
  s.static_framework = true

  s.dependency 'ExpoModulesCore'
  s.frameworks = 'FamilyControls', 'ManagedSettings', 'SwiftUI'

  # Swift/Objective-C compatibility
  s.pod_target_xcconfig = {
    'DEFINES_MODULE' => 'YES',
  }

  s.source_files = "**/*.{h,m,mm,swift,hpp,cpp}"
end
