const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// Ensure vector icons are properly bundled
config.resolver = {
  ...config.resolver,
  assetExts: [...(config.resolver?.assetExts || []), 'ttf', 'otf', 'woff', 'woff2'],
};

// Disable minification to avoid R8 issues
config.transformer = {
  ...config.transformer,
  minifierConfig: {
    ...config.transformer?.minifierConfig,
    compress: {
      drop_console: false,
    },
    mangle: false,
  },
};

module.exports = config;
