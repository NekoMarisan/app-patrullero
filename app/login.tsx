import {
  Alert,
  Pressable,
  SafeAreaView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

import { useState } from "react";

import { router } from "expo-router";

import AsyncStorage from "@react-native-async-storage/async-storage";

import { MaterialIcons } from "@expo/vector-icons";

import { supabase } from "../services/supabase";

import { colors } from "../styles/colors";

import { fonts, radius, shadows, spacing } from "../styles/theme";

export default function Login() {
  const [codigo, setCodigo] = useState("");
  const [password, setPassword] = useState("");
  const [cargando, setCargando] = useState(false);

  const ingresar = async () => {
    if (!codigo.trim() || !password.trim()) {
      Alert.alert("Campos requeridos", "Ingrese sus credenciales");
      return;
    }

    try {
      setCargando(true);

      // 1. BUSCAR OFICIAL POR ESCALAFÓN Y CONTRASEÑA

      const { data: oficial, error: errorOficial } = await supabase
        .from("oficial")
        .select("id_oficial, nombre_completo, rol, acceso")
        .eq("numero_escalafon", codigo.trim())
        .eq("contrasena", password.trim())
        .single();

      if (errorOficial || !oficial) {
        Alert.alert("Acceso denegado", "Escalafón o contraseña incorrectos");
        setCargando(false);
        return;
      }

      if (oficial.acceso !== "EN SERVICIO") {
        Alert.alert(
          "Acceso restringido",
          "Su cuenta no está habilitada. Contacte a la central.",
        );
        setCargando(false);
        return;
      }

      if (oficial.rol !== "Patrullero") {
        Alert.alert(
          "Acceso denegado",
          "Esta app es exclusiva para patrulleros.",
        );
        setCargando(false);
        return;
      }

      // 2. BUSCAR O CREAR EL PATRULLERO

      let { data: patrullero, error: errorPatrullero } = await supabase
        .from("patrullero")
        .select("id_patrullero, placa, id_estado_patrullero")
        .eq("id_oficial", oficial.id_oficial)
        .single();

      // SI NO EXISTE, CREAR UNO AUTOMÁTICAMENTE

      if (errorPatrullero || !patrullero) {
        const { data: nuevoPatrullero, error: errorCrear } = await supabase
          .from("patrullero")
          .insert([
            {
              id_oficial: oficial.id_oficial,
              placa: "",
              ubicacion_actual: "",
              id_estado_patrullero: 1,
            },
          ])
          .select()
          .single();

        if (errorCrear || !nuevoPatrullero) {
          Alert.alert("Error", "No se pudo inicializar la unidad");
          setCargando(false);
          return;
        }

        patrullero = nuevoPatrullero;
      }

      // 3. MARCAR OFICIAL COMO CONECTADO

      const { error: errorAcceso } = await supabase
        .from("oficial")
        .update({
          estado: true,
        })
        .eq("id_oficial", oficial.id_oficial);

      if (errorAcceso) {
        console.log("Error actualizando acceso:", errorAcceso);
      }

      // 4. GUARDAR SESIÓN

      await AsyncStorage.setItem("id_oficial", String(oficial.id_oficial));

      await AsyncStorage.setItem(
        "id_patrullero",
        String(patrullero!.id_patrullero),
      );

      await AsyncStorage.setItem("nombre_oficial", oficial.nombre_completo);

      await AsyncStorage.setItem("placa", patrullero!.placa || "");

      await AsyncStorage.setItem("rol", oficial.rol || "");

      // 5. REDIRECCIONAR

      router.replace("/home");
    } catch (error) {
      console.log(error);
      Alert.alert("Error", "No se pudo iniciar sesión");
    } finally {
      setCargando(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar barStyle="dark-content" backgroundColor={colors.background} />

      <View style={styles.container}>
        {/* ICONO */}

        <View style={styles.iconCircle}>
          <MaterialIcons name="local-police" size={70} color={colors.primary} />
        </View>

        {/* TÍTULO */}

        <Text style={styles.title} allowFontScaling={false}>
          Acceso patrullero
        </Text>

        <Text style={styles.subtitle} allowFontScaling={false}>
          Ingrese las credenciales{"\n"}
          proporcionadas por la central.
        </Text>

        {/* FORMULARIO */}

        <View style={styles.card}>
          {/* ESCALAFÓN */}

          <Text style={styles.label} allowFontScaling={false}>
            Número de escalafón
          </Text>

          <View style={styles.inputContainer}>
            <MaterialIcons name="badge" size={18} color={colors.lightText} />

            <TextInput
              style={styles.input}
              placeholder="Ej. 77889944"
              value={codigo}
              onChangeText={setCodigo}
              keyboardType="default"
              autoCapitalize="none"
              placeholderTextColor="#999"
            />
          </View>

          {/* PASSWORD */}

          <Text style={styles.label} allowFontScaling={false}>
            Contraseña
          </Text>

          <View style={styles.inputContainer}>
            <MaterialIcons name="lock" size={18} color={colors.lightText} />

            <TextInput
              style={styles.input}
              placeholder="Ingrese contraseña"
              secureTextEntry
              value={password}
              onChangeText={setPassword}
              placeholderTextColor="#999"
            />
          </View>

          {/* BOTÓN */}

          <Pressable
            style={[styles.button, cargando && { opacity: 0.7 }]}
            onPress={ingresar}
            disabled={cargando}
          >
            <Text style={styles.buttonText} allowFontScaling={false}>
              {cargando ? "VERIFICANDO..." : "INGRESAR"}
            </Text>
          </Pressable>
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.background,
  },

  container: {
    flex: 1,
    justifyContent: "center",
    paddingHorizontal: spacing.lg,
  },

  iconCircle: {
    width: 110,
    height: 110,
    borderRadius: 55,
    backgroundColor: "#e9f7ec",
    justifyContent: "center",
    alignItems: "center",
    alignSelf: "center",
    marginBottom: spacing.lg,
  },

  title: {
    fontSize: fonts.title,
    color: colors.primary,
    textAlign: "center",
    marginBottom: spacing.xs,
    fontFamily: "PoppinsBold",
  },

  subtitle: {
    fontSize: fonts.text,
    color: colors.lightText,
    textAlign: "center",
    lineHeight: 20,
    marginBottom: spacing.xl,
    fontFamily: "Poppins",
  },

  card: {
    backgroundColor: colors.white,
    borderRadius: radius.large,
    padding: spacing.lg,
    ...shadows.card,
  },

  label: {
    fontSize: fonts.small,
    color: colors.text,
    marginBottom: 6,
    marginTop: spacing.sm,
    fontFamily: "PoppinsBold",
  },

  inputContainer: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#f8f8f8",
    borderWidth: 1,
    borderColor: "#e3e3e3",
    borderRadius: radius.medium,
    paddingHorizontal: spacing.sm,
    marginBottom: spacing.sm,
  },

  input: {
    flex: 1,
    height: 48,
    marginLeft: 10,
    color: colors.text,
    fontSize: fonts.small,
    fontFamily: "Poppins",
  },

  button: {
    backgroundColor: colors.primary,
    paddingVertical: 14,
    borderRadius: radius.medium,
    alignItems: "center",
    marginTop: spacing.lg,
  },

  buttonText: {
    color: colors.white,
    fontSize: fonts.button,
    fontFamily: "PoppinsBold",
  },
});
