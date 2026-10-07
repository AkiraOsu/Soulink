module.exports = {
  expo: {
    name: 'SOULINK',
    slug: 'soulink-expo',
    version: '1.0.1',
    orientation: 'portrait',
    userInterfaceStyle: 'light',
    icon: './assets/icon.png',
    backgroundColor: '#f5f8fc',
    splash: {
      image: './assets/icon.png',
      resizeMode: 'contain',
      backgroundColor: '#f5f8fc',
    },
    platforms: ['android', 'ios'],
    android: { package: 'com.soulink.mobile' },
    ios: { supportsTablet: true },

    extra: { soulinkUrl: process.env.SOULINK_WEB_URL || null },
  },
};
