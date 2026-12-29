// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require("eslint-config-expo/flat");

module.exports = defineConfig([
  expoConfig,
  {
    ignores: ["dist/*"],
    rules: {
      // eslint-config-expo 57 enables the experimental React Compiler rules from
      // eslint-plugin-react-hooks 7. They flag standard React Native Animated
      // ref usage (`useRef(new Animated.Value(...)).current`) and async data
      // loading effects across the existing app; disable those compiler-only
      // checks while keeping all other ESLint rules active.
      'react-hooks/refs': 'off',
      'react-hooks/set-state-in-effect': 'off',
      'react-hooks/immutability': 'off',
    },
  }
]);
