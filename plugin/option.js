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

// The Gradle plugin is published under the SDK version, which is the version of this package.
const resolveSdkVersion = (options) =>
  options?.sdkVersion ?? require('../package.json').version;

module.exports = { resolveTraitsOption, resolveSdkVersion };
