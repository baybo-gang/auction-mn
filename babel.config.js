module.exports = function(api) {
  api.cache(true);
  return {
    presets: ['babel-preset-expo'],
    // Reanimated 4 uses the Worklets Babel transform. Keep it last.
    plugins: ['react-native-worklets/plugin'],
  };
};
