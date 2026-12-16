const assert = require('node:assert/strict');
const { test } = require('node:test');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');

const { loadTraitList, validateTraits } = require('../../plugin/traits');
const {
  withPodfileTraits,
  withGradleTraits,
  withSettingsRepository
} = require('../../plugin/write');

const list = loadTraitList(
  join(
    __dirname,
    '..',
    '..',
    '..',
    '..',
    '..',
    '..',
    'packages',
    'image-codecs',
    'descriptors',
    'traits.json'
  )
);

test('accepts single, aggregate and Apple-only ids on iOS', () => {
  assert.deepEqual(
    validateTraits(
      ['image_qoi_decode', 'image_tiff', 'image_heic_decode'],
      list,
      'ios'
    ),
    ['image_qoi_decode', 'image_tiff', 'image_heic_decode']
  );
});

test('an empty list is valid (no traits)', () => {
  assert.deepEqual(validateTraits([], list, 'android'), []);
});

test('an unknown id throws and names the valid ids', () => {
  assert.throws(
    () => validateTraits(['image_tif_decode'], list, 'ios'),
    (e) =>
      /image_tif_decode/.test(e.message) &&
      /image_tiff_decode/.test(e.message) &&
      /image_qoi_encode/.test(e.message)
  );
});

test('image_heic_decode and defaults are valid on Android', () => {
  assert.deepEqual(
    validateTraits(['defaults', 'image_heic_decode'], list, 'android'),
    ['defaults', 'image_heic_decode']
  );
});

test('Podfile: defaults writes no variable, since every iOS trait is on by default', () => {
  assert.equal(
    withPodfileTraits('platform :ios\n', ['defaults', 'image_heic_decode']),
    'platform :ios\n'
  );
});

test('Podfile: writes the variable once, at the top, and updates it on re-run', () => {
  const podfile = "platform :ios, '16.0'\n";
  const once = withPodfileTraits(podfile, ['image_qoi_decode']);
  assert.match(
    once,
    /^# @imgly\/traits begin\n\$imgly_traits = \['image_qoi_decode'\]\n# @imgly\/traits end\n/
  );
  const twice = withPodfileTraits(once, ['image_qoi_decode', 'image_tiff']);
  assert.equal(twice.match(/\$imgly_traits/g).length, 1);
  assert.match(twice, /\$imgly_traits = \['image_qoi_decode', 'image_tiff'\]/);
  assert.ok(twice.endsWith(podfile));
});

test('Podfile: undefined traits removes the block (absent = all)', () => {
  const once = withPodfileTraits('platform :ios\n', ['image_qoi_decode']);
  assert.equal(withPodfileTraits(once, undefined), 'platform :ios\n');
});

test('Gradle: applies the plugin and writes the enabled block once', () => {
  const gradle = 'android {\n}\n';
  const once = withGradleTraits(gradle, ['image_qoi_decode'], list);
  assert.match(
    once,
    /^\/\/ @imgly\/traits plugin begin\nplugins \{ id 'ly\.img\.engine\.traits' \}\n/
  );
  assert.match(once, /imglyTraits \{\n {4}enabled\('image_qoi_decode'\)\n\}/);
  const twice = withGradleTraits(once, ['image_tiff'], list);
  assert.equal(twice.match(/imglyTraits/g).length, 1);
  assert.match(twice, /enabled\('image_tiff'\)/);
  assert.equal(withGradleTraits(twice, undefined, list), gradle);
});

test('Gradle: image_heic_decode and defaults are written, an empty list enables nothing', () => {
  assert.match(
    withGradleTraits('', ['defaults', 'image_heic_decode'], list),
    /enabled\('defaults', 'image_heic_decode'\)\n/
  );
  assert.match(withGradleTraits('', [], list), /enabled\(\)/);
});

test('Gradle: a release version is written into the plugins block, before other statements', () => {
  const out = withGradleTraits(
    "apply plugin: 'com.android.application'\n",
    ['image_qoi_decode'],
    list,
    '1.83.0'
  );
  assert.match(
    out,
    /plugins \{ id 'ly\.img\.engine\.traits' version '1\.83\.0' \}/
  );
  assert.ok(out.indexOf('plugins {') < out.indexOf('apply plugin'));
});

test('Gradle: a fixture project output is stable and reversible', () => {
  const fixture = readFileSync(
    join(__dirname, 'fixtures', 'app-build.gradle'),
    'utf8'
  );
  const once = withGradleTraits(fixture, ['image_qoi_decode'], list);
  assert.equal(
    readFileSync(
      join(__dirname, 'fixtures', 'app-build.expected.gradle'),
      'utf8'
    ),
    once
  );
  assert.equal(withGradleTraits(once, undefined, list), fixture);
});

test('Gradle settings: a release version adds the IMG.LY repository to the plugin repositories', () => {
  const settings =
    'pluginManagement {\n  includeBuild("../node_modules/@react-native/gradle-plugin")\n}\ninclude \':app\'\n';
  const once = withSettingsRepository(settings, true);
  assert.match(
    once,
    /^pluginManagement \{\n\/\/ @imgly\/traits repository begin\n {2}repositories \{/
  );
  assert.match(once, /maven \{ url 'https:\/\/maven\.img\.ly\/maven' \}/);
  assert.match(once, /gradlePluginPortal\(\)/);
  assert.equal(withSettingsRepository(once, true), once);
  assert.equal(withSettingsRepository(once, false), settings);
  // Without a pluginManagement block, one is added at the top.
  assert.match(
    withSettingsRepository("include ':app'\n", true),
    /^pluginManagement \{\n\/\/ @imgly\/traits repository begin\n/
  );
});
