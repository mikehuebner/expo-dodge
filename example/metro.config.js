const { getDefaultConfig } = require('expo/metro-config');
const path = require('path');

const config = getDefaultConfig(__dirname);

// Let Metro read the module's source in the parent folder.
config.watchFolders = [path.resolve(__dirname, '..')];

module.exports = config;
