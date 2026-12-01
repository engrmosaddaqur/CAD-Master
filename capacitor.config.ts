const capacitorConfig = {
  appId: 'com.cadmaster.app',
  appName: 'CAD MASTER',
  webDir: 'dist',
  bundledWebRuntime: false,
  android: {
    backgroundColor: '#1b1e24',
    allowMixedContent: false,
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 1500,
      backgroundColor: '#141820',
      showSpinner: false,
    },
  },
};

export default capacitorConfig;
