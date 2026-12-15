// Stand-in for stylesheet imports under the unit tests. Class-name lookups
// return the key itself, so `styles.foo === 'foo'`.
module.exports = new Proxy({}, {
  get: (target, key) => (key === '__esModule' ? false : key),
});
