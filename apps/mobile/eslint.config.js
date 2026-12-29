// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

/** Dates look the same on every screen (#493); the web's config has the same rule. */
const DATE_FORMATTER = {
  selector:
    ':matches(MemberExpression[object.name="Intl"][property.name="DateTimeFormat"], MemberExpression[property.name=/^toLocale(Date|Time)String$/], CallExpression[callee.property.name="toLocaleString"]:matches([arguments.length=2], [callee.object.callee.name="Date"]))',
  message: 'Use the shared date functions: @aresocial/shared/format, or event-time for events and deadlines.',
};

module.exports = defineConfig([
  expoConfig,
  { files: ['src/**'], rules: { 'no-restricted-syntax': ['error', DATE_FORMATTER] } },
  {
    ignores: ['dist/*'],
  },
]);
