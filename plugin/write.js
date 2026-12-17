const { DEFAULTS, validTraitIds } = require('./traits');

const quoted = (ids) => ids.map((id) => `'${id}'`).join(', ');

// Replaces the marked block between `begin` and `end`, or inserts `block` (at `where`) when there is none.
// A missing block (`undefined`) removes it.
const upsertBlock = (contents, [begin, end], block, where) => {
  const existing = new RegExp(`${begin}\\n[\\s\\S]*?${end}\\n?`);
  const marked = block === undefined ? '' : `${begin}\n${block}\n${end}\n`;
  if (existing.test(contents)) return contents.replace(existing, marked);
  return where === 'top'
    ? marked + contents
    : `${contents}${
        contents === '' || contents.endsWith('\n') ? '' : '\n'
      }${marked}`;
};

const PODFILE_MARKS = ['# @imgly/traits begin', '# @imgly/traits end'];
// On iOS `defaults` is every trait, which is what an absent variable gives (HEIC is built into the engine there).
const withPodfileTraits = (podfile, ids) => {
  const ios = ids && !ids.includes(DEFAULTS) ? ids : undefined;
  return upsertBlock(
    podfile,
    PODFILE_MARKS,
    ios && `$imgly_traits = [${quoted(ios)}]`,
    'top'
  );
};

const GRADLE_PLUGIN_MARKS = [
  '// @imgly/traits plugin begin',
  '// @imgly/traits plugin end'
];
const GRADLE_MARKS = ['// @imgly/traits begin', '// @imgly/traits end'];

// `version` is the SDK version a release publishes the plugin under; without it the plugin must resolve through an
// included build (`withSettingsPluginSource`).
const withGradleTraits = (gradle, ids, list, version) => {
  // Only ids that exist on Android; the Gradle plugin knows `defaults` and enables HEIC only when it is listed.
  const android =
    ids && ids.filter((id) => validTraitIds(list, 'android').includes(id));
  const suffix = version ? ` version '${version}'` : '';
  // A plugins block must precede every other statement of the script.
  const withPlugin = upsertBlock(
    gradle,
    GRADLE_PLUGIN_MARKS,
    android && `plugins { id 'ly.img.engine.traits'${suffix} }`,
    'top'
  );
  return upsertBlock(
    withPlugin,
    GRADLE_MARKS,
    android && `imglyTraits {\n    enabled(${quoted(android)})\n}`,
    'bottom'
  );
};

const SETTINGS_MARKS = [
  '// @imgly/traits repository begin',
  '// @imgly/traits repository end'
];
const PLUGIN_REPOSITORIES = `  repositories {
    gradlePluginPortal()
    google()
    mavenCentral()
    maven { url 'https://maven.img.ly/maven' }
  }`;

// A released plugin resolves from the IMG.LY Maven repository, which `pluginManagement` must list. Repositories
// blocks add up, so the plugin's block goes first in the existing `pluginManagement`. `gradlePlugin` is the result of
// `resolveGradlePlugin`, with `build` relative to the settings file; `undefined` removes the block.
const withSettingsPluginSource = (settings, gradlePlugin) => {
  const block =
    gradlePlugin &&
    (gradlePlugin.build
      ? `  includeBuild('${gradlePlugin.build}')`
      : PLUGIN_REPOSITORIES);
  const start = settings.match(/^pluginManagement \{\n/m);
  if (!start)
    return block
      ? `pluginManagement {\n${upsertBlock(
          '',
          SETTINGS_MARKS,
          block
        )}}\n${settings}`
      : settings;
  const at = start.index + start[0].length;
  return (
    settings.slice(0, at) +
    upsertBlock(settings.slice(at), SETTINGS_MARKS, block, 'top')
  );
};

module.exports = {
  withPodfileTraits,
  withGradleTraits,
  withSettingsPluginSource
};
