const { existsSync, readFileSync, writeFileSync } = require('node:fs');
const { join, relative, sep } = require('node:path');
const {
  withAppBuildGradle,
  withDangerousMod,
  withSettingsGradle
} = require('expo/config-plugins');

const { resolveGradlePlugin, resolveTraitsOption } = require('./plugin/option');
const { loadTraitList } = require('./plugin/traits');
const {
  withGradleTraits,
  withPodfileTraits,
  withSettingsPluginSource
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
  const gradlePlugin = ids && resolveGradlePlugin(options);
  config = withAppBuildGradle(config, (c) => {
    c.modResults.contents = withGradleTraits(
      c.modResults.contents,
      ids,
      list,
      gradlePlugin?.version
    );
    return c;
  });
  config = withSettingsGradle(config, (c) => {
    c.modResults.contents = withSettingsPluginSource(
      c.modResults.contents,
      gradlePlugin?.build
        ? {
            build: relative(
              c.modRequest.platformProjectRoot,
              gradlePlugin.build
            )
              .split(sep)
              .join('/')
          }
        : gradlePlugin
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
