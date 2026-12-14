interface CapacitorConfig {
  appId: string;
  appName: string;
  webDir: string;
  bundledWebRuntime?: boolean;
  plugins?: {
    SystemBars?: {
      insetsHandling?: 'native' | 'css' | 'disable';
      style?: 'DARK' | 'LIGHT' | 'DEFAULT';
    };
  };
}

const config: CapacitorConfig = {
  appId: 'com.travelgezi.app',
  appName: 'Gezi',
  webDir: 'dist',
  bundledWebRuntime: false,
  plugins: {
    SystemBars: {
      insetsHandling: 'disable',
    },
  },
};

export default config;
