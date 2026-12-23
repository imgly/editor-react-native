const { execFileSync } = require('node:child_process');
const assert = require('node:assert/strict');
const { test } = require('node:test');
const { join } = require('node:path');

const { existsSync, readFileSync } = require('node:fs');
const {
  resolveGradlePlugin,
  resolveTraitsOption
} = require('../../plugin/option');

const root = join(__dirname, '..', '..');
const fixture = join(
  root,
  '..',
  '..',
  '..',
  '..',
  'packages',
  'image-codecs',
  'descriptors',
  'traits.json'
);

test('prebuild fails on an unknown id naming valid ids (iOS and Android)', () => {
  assert.throws(
    () => resolveTraitsOption({ traits: ['image_nope'] }, fixture),
    /image_nope.*image_qoi_decode/s
  );
});

test('no option means defaults: nothing is written', () => {
  assert.equal(resolveTraitsOption({}, fixture), undefined);
  assert.equal(resolveTraitsOption(undefined, fixture), undefined);
});

test('traits must be an array of strings', () => {
  assert.throws(
    () => resolveTraitsOption({ traits: 'image_qoi_decode' }, fixture),
    /traits.*array/
  );
});

test('a valid list passes through', () => {
  assert.deepEqual(
    resolveTraitsOption({ traits: ['image_qoi_decode'] }, fixture),
    ['image_qoi_decode']
  );
});

test('in the monorepo the Gradle plugin is the one of the repository, since its version exists only after a release', () => {
  const { build, version } = resolveGradlePlugin({});
  assert.equal(version, undefined);
  assert.ok(existsSync(join(build, 'build.gradle.kts')), build);
});

test('the published package takes the Gradle plugin of its own version', () => {
  const { version } = JSON.parse(
    readFileSync(join(root, 'package.json'), 'utf8')
  );
  assert.deepEqual(resolveGradlePlugin({}, join(root, 'no-repository')), {
    version
  });
});

test('sdkVersion takes a published Gradle plugin, also in the monorepo', () => {
  assert.deepEqual(resolveGradlePlugin({ sdkVersion: '9.9.9' }), {
    version: '9.9.9'
  });
});

test('the fixture settings include the in-repo Gradle plugin build', () => {
  const settings = readFileSync(
    join(__dirname, 'fixtures', 'settings.gradle'),
    'utf8'
  );
  const path = settings.match(/includeBuild\("([^"]+)"\)/)[1];
  assert.ok(existsSync(join(__dirname, 'fixtures', path, 'build.gradle.kts')));
});

test('the npm package contains the plugin and the trait list it reads at runtime', () => {
  const out = execFileSync('npm', ['pack', '--dry-run', '--json'], {
    cwd: root,
    encoding: 'utf8'
  });
  const files = JSON.parse(out)[0].files.map((f) => f.path);
  for (const file of [
    'app.plugin.js',
    'plugin/option.js',
    'plugin/traits.js',
    'plugin/write.js'
  ]) {
    assert.ok(files.includes(file), file);
  }
  // scripts/copy_traits_list.sh copies traits.json into the published module, so it is listed but not in the repo.
  assert.ok(
    JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')).files.includes(
      'traits.json'
    )
  );
});

test('the plugin requires only node: modules, its own files and its peer dependency expo', () => {
  const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
  const source = readFileSync(join(root, 'app.plugin.js'), 'utf8');
  const required = [...source.matchAll(/require\('([^']+)'\)/g)].map(
    (m) => m[1]
  );
  const undeclared = required.filter(
    (name) =>
      !name.startsWith('node:') &&
      !name.startsWith('.') &&
      !Object.keys(pkg.peerDependencies ?? {}).includes(name.split('/')[0])
  );
  assert.deepEqual(undeclared, []);
});
