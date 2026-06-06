import "dotenv/config";

export default {
  expo: {
    name: "app-patrullero",
    slug: "app-patrullero",
    version: "1.0.0",
    orientation: "portrait",
    icon: "./assets/images/icon.png",
    scheme: "apppatrullero",
    userInterfaceStyle: "automatic",
    newArchEnabled: true,
    ios: {
      supportsTablet: true
    },
    android: {
      adaptiveIcon: {
        backgroundColor: "#E6F4FE",
        foregroundImage: "./assets/images/android-icon-foreground.png",
        backgroundImage: "./assets/images/android-icon-background.png",
        monochromeImage: "./assets/images/android-icon-monochrome.png"
      },
      edgeToEdgeEnabled: true,
      predictiveBackGestureEnabled: false
    },
    web: {
      output: "static",
      favicon: "./assets/images/favicon.png"
    },
    plugins: [
      "expo-router",
      [
        "expo-splash-screen",
        {
          image: "./assets/images/splash-icon.png",
          imageWidth: 200,
          resizeMode: "contain",
          backgroundColor: "#ffffff",
          dark: {
            backgroundColor: "#000000"
          }
        }
      ],
      "expo-font",
      [
        "expo-location",
        {
          locationAlwaysAndWhenInUsePermission: "La app necesita tu ubicación para mostrarla a la central.",
          locationAlwaysPermission: "La app necesita tu ubicación en segundo plano.",
          locationWhenInUsePermission: "La app necesita tu ubicación mientras está activa."
        }
      ]
    ],
    experiments: {
      typedRoutes: true,
      reactCompiler: true
    },
    extra: {
      orsApiKey: process.env.ORS_API_KEY
    }
  }
};