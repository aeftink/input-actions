// Project-wide config: a `babel` key in package.json is file-relative and
// would not reach files under node_modules.
module.exports = {
  presets: [['@babel/preset-env', { targets: { node: 'current' } }]],
};
