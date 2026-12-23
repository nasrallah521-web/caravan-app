// The app name lives in one place: src/config/brand.json.
// Everything else comes from app.json.
const brand = require('./src/config/brand.json');

module.exports = ({ config }) => ({ ...config, name: brand.name });
