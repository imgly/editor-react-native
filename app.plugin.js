const { existsSync, readFileSync, writeFileSync } = require('node:fs');
const { join } = require('node:path');
const {
  withAppBuildGradle,
  withDangerousMod,
  withSettingsGradle
} = require('expo/config-plugins');

const { resolveSdkVersion, resolveTraitsOption } = require('./plugin/option');
const { loadTraitList } = require('./plugin/traits');
const {
  withGradleTraits,
  withPodfileTraits,
  withSettingsRepository
} = require('./plugin/write');

// Expo config plugin `["@imgly/editor-react-native", { "traits": [...] }]`: selects the CE.SDK traits (optional SDK
// parts, such as image codecs) of the generated native projects.

// Packaged next to the plugin (scripts/copy_traits_list.sh); in the monorepo it is the generated descriptor.
const listPath = [
  join(__dirname, 'traits.json'),
  join(
    __dirname,
    '..',
    '..',
    '..',
    '..',
    'packages',
    'image-codecs',
    'descriptors',
    'traits.json'
  )
].find(existsSync);

module.exports = (config, options) => {
  const ids = resolveTraitsOption(options, listPath);
  const list = loadTraitList(listPath);
  config = withAppBuildGradle(config, (c) => {
    const version = ids && resolveSdkVersion(options);
    c.modResults.contents = withGradleTraits(
      c.modResults.contents,
      ids,
      list,
      version
    );
    return c;
  });
  config = withSettingsGradle(config, (c) => {
    c.modResults.contents = withSettingsRepository(
      c.modResults.contents,
      ids !== undefined
    );
    return c;
  });
  return withDangerousMod(config, [
    'ios',
    (c) => {
      const podfile = join(c.modRequest.platformProjectRoot, 'Podfile');
      writeFileSync(
        podfile,
        withPodfileTraits(readFileSync(podfile, 'utf8'), ids)
      );
      return c;
    }
  ]);
};
