require 'json'

# Every wrapper ships its own copy, so a Podfile with two of them loads this twice: the first definition stays.
return if defined?(ImglyTraits)

# Turns the Podfile variable `$imgly_traits` into the IMGLYTraits pods a wrapper depends on.
# Absent (nil) means every trait: the bare pod, whose default subspecs are all traits.
module ImglyTraits
  LIST_FILE = 'traits.json'.freeze
  MONOREPO_LIST = File.join('packages', 'image-codecs', 'descriptors', 'traits.json').freeze

  # The list is packaged next to this file; in the monorepo it is the generated descriptor.
  def self.list_path(dir = __dir__)
    packaged = File.join(dir, LIST_FILE)
    return packaged if File.exist?(packaged)

    current = File.expand_path(dir)
    until current == '/'
      candidate = File.join(current, MONOREPO_LIST)
      return candidate if File.exist?(candidate)

      current = File.dirname(current)
    end
    raise "imgly_traits: cannot find #{LIST_FILE}"
  end

  # nil when absent ("all": the IMGLYTraits default subspecs), else Core plus the listed traits.
  def self.subspecs(ids, list_path = self.list_path)
    return nil if ids.nil?

    list = JSON.parse(File.read(list_path))
    ios = list.select { |t| t['platforms']&.include?('ios') }
    valid = ios.map { |t| t['id'] }
    # `defaults`: every iOS trait that is not opt-in there, as the bare pod's default subspecs. A built-in one (HEIC:
    # IMGLYEngine decodes it through ImageIO) is left out; listed by its id it is an empty subspec.
    defaults = ios.select do |t|
      t['direction'] && !t.fetch('optIn', []).include?('ios') && !t.fetch('builtIn', []).include?('ios')
    end.map { |t| t['id'] }
    expands = list.select { |t| t['expands'] }.to_h { |t| [t['id'], t['expands']] }.merge('defaults' => defaults)
    unknown = ids.reject { |id| valid.include?(id) || expands.fetch(id, []).any? { |e| valid.include?(e) } }
    unless unknown.empty?
      raise "$imgly_traits has unknown trait id(s): #{unknown.join(', ')}. " \
            "Valid ids: #{(valid + expands.keys).join(', ')}"
    end

    # Core registers nothing; each listed trait subspec adds its own registration.
    ['Core'] + ids.flat_map { |id| expands.fetch(id, [id]) }.uniq
  end

  # The pod names for `s.dependency`: the bare pod when absent, else Core and the listed subspecs.
  def self.dependencies(ids, list_path = nil)
    return ['IMGLYTraits'] if ids.nil?

    subspecs(ids, list_path || self.list_path).map { |id| "IMGLYTraits/#{id}" }
  end
end
