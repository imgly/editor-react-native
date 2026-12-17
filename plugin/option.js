const { existsSync } = require('node:fs');
const { join } = require('node:path');

const { loadTraitList, validateTraits } = require('./traits');

// `undefined` (option absent) means defaults: the native projects stay untouched.
const resolveTraitsOption = (options, listPath) => {
  const traits = options?.traits;
  if (traits === undefined) return undefined;
  if (!Array.isArray(traits) || !traits.every((id) => typeof id === 'string')) {
    throw new Error('The "traits" option must be an array of trait id strings');
  }
  // iOS has every id Android has plus the Apple-only ones, so it is the superset to validate against.
  return validateTraits(traits, loadTraitList(listPath), 'ios');
};

const REPOSITORY_GRADLE_PLUGIN = join(
  __dirname,
  '..',
  '..',
  '..',
  '..',
  '..',
  'bindings',
  'android',
  'traits-gradle-plugin'
);

// A release publishes the Gradle plugin under the SDK version, which is the version of this package. Between releases
// that version of the plugin can be missing, so an app in the monorepo builds the plugin of the repository.
const resolveGradlePlugin = (
  options,
  repositoryPlugin = REPOSITORY_GRADLE_PLUGIN
) => {
  if (options?.sdkVersion) return { version: options.sdkVersion };
  if (existsSync(repositoryPlugin)) return { build: repositoryPlugin };
  return { version: require('../package.json').version };
};

module.exports = { resolveTraitsOption, resolveGradlePlugin };
