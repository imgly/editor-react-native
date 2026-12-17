const { readFileSync } = require('node:fs');

const loadTraitList = (path) => JSON.parse(readFileSync(path, 'utf8'));

const DEFAULTS = 'defaults';

// `defaults`, the single ids that exist on the platform, then the aggregates (`image_<format>`) with at least one of
// them.
const validTraitIds = (list, platform) => {
  const singles = list
    .filter((t) => t.platforms?.includes(platform))
    .map((t) => t.id);
  const aggregates = list
    .filter((t) => t.expands?.some((id) => singles.includes(id)))
    .map((t) => t.id);
  return [DEFAULTS, ...singles, ...aggregates];
};

const validateTraits = (ids, list, platform) => {
  const valid = validTraitIds(list, platform);
  const unknown = ids.filter((id) => !valid.includes(id));
  if (unknown.length > 0) {
    throw new Error(
      `Unknown trait id(s) for ${platform}: ${unknown.join(
        ', '
      )}. Valid ids: ${valid.join(', ')}`
    );
  }
  return ids;
};

module.exports = { DEFAULTS, loadTraitList, validTraitIds, validateTraits };
