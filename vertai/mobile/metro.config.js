const { getDefaultConfig } = require('expo/metro-config');
const path = require('path');

const config = getDefaultConfig(__dirname);

// Lock Metro to this project directory only — prevents resolving files
// from sibling projects in parent directories.
config.watchFolders = [path.resolve(__dirname)];
config.resolver.nodeModulesPaths = [path.resolve(__dirname, 'node_modules')];

module.exports = config;
