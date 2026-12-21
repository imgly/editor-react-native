require 'json'
require_relative 'imgly_traits'

package = JSON.parse(File.read(File.join(__dir__, 'package.json')))

Pod::Spec.new do |s|
  s.name            = 'IMGLYEditorModule'
  s.version         = package['version']
  s.summary         = package['description']
  s.description     = package['description']
  s.homepage        = package['homepage']
  s.license         = package['license']
  s.platforms       = { ios: '16.0' }
  s.author          = package['author']
  s.source          = { path: './ios' }

  s.source_files = 'ios/**/*.{h,m,mm,swift}'
  # ios/Package.swift is the manifest for React Native's experimental Swift
  # Package Manager mode, not a source file.
  s.exclude_files = ['ios/StarterKits/**/*StarterKit.swift', 'ios/Package.swift']
  s.resources = 'ios/StarterKits/*.{scene,png}'

  # 'All' without the IMGLYUI 'Traits' subspec, which would bring every trait: `$imgly_traits` below chooses them.
  s.dependency 'IMGLYUI/All', s.version.to_s

  # Podfile `$imgly_traits = [...]` selects the image trait subspecs; absent means all.
  ImglyTraits.dependencies($imgly_traits).each { |name| s.dependency name, s.version.to_s }

  install_modules_dependencies(s)
end
