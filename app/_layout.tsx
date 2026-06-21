import { Stack } from "expo-router";
import { useFonts } from "expo-font";
import {
  ActivityIndicator,
  View,
  Platform
} from "react-native";
import { useEffect } from "react";
import * as Notifications from "expo-notifications";
import * as Device from "expo-device";
import AsyncStorage from "@react-native-async-storage/async-storage";
import Constants from "expo-constants";
import { supabase } from "../services/supabase";

// Cómo mostrar notificaciones con la app abierta
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert:  true,
    shouldPlaySound:  true,
    shouldSetBadge:   true,
    shouldShowBanner: true,
    shouldShowList:   true
  })
});

async function registrarPushToken() {
  // Solo funciona en dispositivo físico con development build
  if (!Device.isDevice) return;

  try {
    // Pedir permiso
    const { status: existente } =
      await Notifications.getPermissionsAsync();

    let status = existente;

    if (existente !== "granted") {
      const { status: nuevo } =
        await Notifications.requestPermissionsAsync();
      status = nuevo;
    }

    if (status !== "granted") return;

    // Canal para Android
    if (Platform.OS === "android") {
      await Notifications.setNotificationChannelAsync("alertas", {
        name:             "Alertas de emergencia",
        importance:       Notifications.AndroidImportance.MAX,
        sound:            "default",
        vibrationPattern: [0, 250, 250, 250],
        lightColor:       "#E53935"
      });
    }

    // projectId desde app.json → extra.eas.projectId
    const projectId =
      Constants.expoConfig?.extra?.eas?.projectId;

    if (!projectId) {
      // En Expo Go no hay projectId — ignorar silenciosamente
      console.log("Push tokens: no disponible en Expo Go, usa un development build.");
      return;
    }

    // Obtener token
    const tokenData =
      await Notifications.getExpoPushTokenAsync({ projectId });
    const token = tokenData.data;

    // Guardar localmente
    await AsyncStorage.setItem("push_token", token);

    // Guardar en Supabase
    const idPatrullero =
      await AsyncStorage.getItem("id_patrullero");

    if (idPatrullero) {
      await supabase
        .from("patrullero")
        .update({ push_token: token })
        .eq("id_patrullero", Number(idPatrullero));
    }

  } catch (error) {
    // No romper la app si las notificaciones fallan (ej. Expo Go)
    console.log("Push token no registrado:", error);
  }
}

export default function Layout() {

  const [fontsLoaded] = useFonts({
    Poppins:     require("../assets/fonts/Poppins-Regular.ttf"),
    PoppinsBold: require("../assets/fonts/Poppins-Bold.ttf")
  });

  useEffect(() => {
    registrarPushToken();
  }, []);

  if (!fontsLoaded) {
    return (
      <View style={{
        flex:           1,
        justifyContent: "center",
        alignItems:     "center"
      }}>
        <ActivityIndicator size="large" />
      </View>
    );
  }

  return <Stack screenOptions={{ headerShown: false }} />;
}