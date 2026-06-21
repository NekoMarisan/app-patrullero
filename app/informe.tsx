import {
  Alert,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

import { useState } from "react";

import {
  router,
  useLocalSearchParams
} from "expo-router";

import { MaterialIcons } from "@expo/vector-icons";

import * as ImagePicker from "expo-image-picker";

import * as FileSystem from "expo-file-system/legacy";

import { decode } from "base64-arraybuffer";

import AsyncStorage from "@react-native-async-storage/async-storage";

import { SafeAreaView } from "react-native-safe-area-context";

import Header from "../components/Header";

import { supabase } from "../services/supabase";

import { colors } from "../styles/colors";

import {
  fonts,
  spacing,
  radius,
  shadows
} from "../styles/theme";

const ESTADO_REVISION   = 5;
const MAX_FOTOS         = 3;

export default function Informe() {

  const {
    id_asignacion,
    id_alerta,
    codigo
  } = useLocalSearchParams();

  const [descripcion, setDescripcion] = useState("");
  const [fotos, setFotos]             = useState<any[]>([]);
  const [enviando, setEnviando]       = useState(false);

  // ── TOMAR FOTO ─────────────────────────────────────────────────────────────

  const tomarFoto = async () => {
    if (fotos.length >= MAX_FOTOS) {
      Alert.alert("Límite alcanzado", `Máximo ${MAX_FOTOS} fotos por informe`);
      return;
    }
    const { status } = await ImagePicker.requestCameraPermissionsAsync();
    if (status !== "granted") {
      Alert.alert("Permiso requerido", "Necesitamos acceso a la cámara");
      return;
    }
    const result = await ImagePicker.launchCameraAsync({
      quality: 0.7,
      allowsEditing: false
    });
    if (!result.canceled) setFotos(prev => [...prev, result.assets[0]]);
  };

  const seleccionarFotos = async () => {
    const restantes = MAX_FOTOS - fotos.length;
    if (restantes <= 0) {
      Alert.alert("Límite alcanzado", `Máximo ${MAX_FOTOS} fotos por informe`);
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      quality:    0.7,
      allowsMultipleSelection: true,
      selectionLimit: restantes
    });
    if (!result.canceled) {
      setFotos(prev => [...prev, ...result.assets].slice(0, MAX_FOTOS));
    }
  };

  const eliminarFoto = (index: number) => {
    setFotos(prev => prev.filter((_, i) => i !== index));
  };

  // ── SUBIR UNA FOTO ─────────────────────────────────────────────────────────

  const subirFoto = async (foto: any): Promise<string | null> => {
    try {
      const base64 = await FileSystem.readAsStringAsync(foto.uri, {
        encoding: "base64"
      });
      const arrayBuffer = decode(base64);
      const extension   = foto.uri.split(".").pop() || "jpg";
      const fileName    = `reporte_${Date.now()}_${Math.random().toString(36).slice(2)}.${extension}`;

      const { error: uploadError } = await supabase.storage
        .from("evidencias")
        .upload(fileName, arrayBuffer, {
          contentType: foto.mimeType || "image/jpeg"
        });

      if (uploadError) {
        console.log("Error subiendo foto:", uploadError);
        return null;
      }

      const { data } = supabase.storage
        .from("evidencias")
        .getPublicUrl(fileName);

      return data.publicUrl;
    } catch (e) {
      console.log(e);
      return null;
    }
  };

  // ── ENVIAR ─────────────────────────────────────────────────────────────────

  const enviar = async () => {
    if (!descripcion.trim()) {
      Alert.alert("Informe incompleto", "Debe completar el detalle de la intervención");
      return;
    }

    Alert.alert(
      "Confirmar envío",
      "¿Desea finalizar y enviar el informe?",
      [
        { text: "Cancelar", style: "cancel" },
        {
          text: "Sí, enviar",
          onPress: async () => {
            try {
              setEnviando(true);

              const idPatrullero = await AsyncStorage.getItem("id_patrullero");

              // 1. SUBIR FOTOS

              for (const foto of fotos) {
                const url = await subirFoto(foto);
                if (url) {
                  await supabase
                    .from("evidencia")
                    .insert([{
                      id_alerta:      Number(id_alerta),
                      tipo_evidencia: "imagen",
                      archivo:        url,
                      fecha_subida:   new Date().toISOString()
                    }]);
                }
              }

              // 2. INSERTAR REPORTE
              const { error: errorReporte } = await supabase
                .from("reporte_alerta")
                .insert([{
                  id_alerta:           Number(id_alerta),
                  id_patrullero:       Number(idPatrullero),
                  descripcion_reporte: descripcion.trim(),
                  resultado:           "ATENDIDO",
                  fecha_reporte:       new Date().toISOString()
                }]);

              if (errorReporte) {
                console.log("Error reporte:", JSON.stringify(errorReporte));
                Alert.alert("Error", "No se pudo guardar el informe");
                return;
              }

              // ✅ AGREGAR AQUÍ
              await supabase.from("log_actividad").insert([{
                id_oficial: Number(idPatrullero),
                id_alerta:  Number(id_alerta),
                accion:     "INFORME",
                descripcion: `Patrullero envió informe de atención — Caso: ${codigo || id_alerta}`,
              }]);

              // 3. ASIGNACIÓN → REVISION (5)
              // El despachador es quien libera al patrullero

              const { error: errorAsig } = await supabase
                .from("asignacion_patrulla")
                .update({ id_estado_asignacion: ESTADO_REVISION })
                .eq("id_asignacion", Number(id_asignacion));

              if (errorAsig) console.log("Error asignacion:", JSON.stringify(errorAsig));

              // 4. PATRULLERO → REVISION (5)
              const { error: errorPat } = await supabase
                .from("patrullero")
                .update({ id_estado_patrullero: ESTADO_REVISION })
                .eq("id_patrullero", Number(idPatrullero));

              if (errorPat) console.log("Error patrullero:", JSON.stringify(errorPat));

              // ✅ AQUÍ
              const { data: pat } = await supabase
                .from("patrullero")
                .select("id_oficial")
                .eq("id_patrullero", Number(idPatrullero))
                .single();

              await supabase.from("log_actividad").insert([{
                id_oficial:  pat?.id_oficial,
                id_alerta:   Number(id_alerta),
                accion:      "INFORME",
                descripcion: `Patrullero envió informe de atención — Caso: ${codigo || id_alerta}`,
              }]);

              Alert.alert(
                "Informe enviado",
                "El informe fue enviado al despachador para revisión",
                [{ text: "OK", onPress: () => router.replace("/home") }]
              );

            } catch (error) {
              console.log(error);
              Alert.alert("Error", "Ocurrió un error inesperado");
            } finally {
              setEnviando(false);
            }
          }
        }
      ]
    );
  };

  // ── RENDER ─────────────────────────────────────────────────────────────────

  return (

    <SafeAreaView style={styles.safe} edges={["bottom"]}>

      <Header title="INFORME DE ATENCIÓN" back />

      <ScrollView
        contentContainerStyle={styles.container}
        showsVerticalScrollIndicator={false}
      >

        {/* ICONO */}
        <View style={styles.iconBox}>
          <MaterialIcons name="assignment" size={58} color={colors.primary} />
          <Text style={styles.title} allowFontScaling={false}>
            Informe policial
          </Text>
          <Text style={styles.subtitle} allowFontScaling={false}>
            {codigo ? `Caso: ${codigo}` : "Registre el detalle de la intervención"}
          </Text>
        </View>

        {/* FORMULARIO */}
        <View style={styles.card}>

          {/* DESCRIPCIÓN */}
          <Text style={styles.label} allowFontScaling={false}>
            Detalle de la intervención
          </Text>
          <TextInput
            style={styles.input}
            placeholder="Describa el procedimiento realizado..."
            placeholderTextColor="#999"
            multiline
            value={descripcion}
            onChangeText={setDescripcion}
          />

          {/* FOTOS */}
          <View style={styles.fotoHeader}>
            <Text style={[styles.label, { marginTop: spacing.md, marginBottom: 0 }]} allowFontScaling={false}>
              Fotos de evidencia (opcional)
            </Text>
            <Text style={styles.fotoContador} allowFontScaling={false}>
              {fotos.length}/{MAX_FOTOS}
            </Text>
          </View>

          {/* PREVISUALIZACIÓN DE FOTOS */}
          {fotos.length > 0 && (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={styles.fotosScroll}
              contentContainerStyle={styles.fotosScrollContent}
            >
              {fotos.map((foto, index) => (
                <View key={index} style={styles.fotoThumbContainer}>
                  <Image source={{ uri: foto.uri }} style={styles.fotoThumb} />
                  <Pressable
                    style={styles.fotoEliminar}
                    onPress={() => eliminarFoto(index)}
                  >
                    <MaterialIcons name="close" size={14} color="#fff" />
                  </Pressable>
                </View>
              ))}
            </ScrollView>
          )}

          {/* BOTONES FOTO */}
          {fotos.length < MAX_FOTOS && (
            <View style={styles.fotoOpciones}>
              <Pressable style={styles.fotoBtn} onPress={tomarFoto}>
                <MaterialIcons name="camera-alt" size={22} color={colors.primary} />
                <Text style={styles.fotoBtnText} allowFontScaling={false}>
                  Cámara
                </Text>
              </Pressable>
              <Pressable style={styles.fotoBtn} onPress={seleccionarFotos}>
                <MaterialIcons name="photo-library" size={22} color={colors.primary} />
                <Text style={styles.fotoBtnText} allowFontScaling={false}>
                  Galería
                </Text>
              </Pressable>
            </View>
          )}

          {/* INFO */}
          <View style={styles.infoBox}>
            <MaterialIcons name="info-outline" size={18} color={colors.primary} />
            <Text style={styles.infoText} allowFontScaling={false}>
              El informe será revisado por el despachador antes de cerrar el caso.
            </Text>
          </View>

        </View>

        {/* BOTÓN */}
        <Pressable
          style={[styles.button, enviando && { opacity: 0.7 }]}
          onPress={enviar}
          disabled={enviando}
        >
          <Text style={styles.buttonText} allowFontScaling={false}>
            {enviando ? "ENVIANDO..." : "FINALIZAR INFORME"}
          </Text>
        </Pressable>

      </ScrollView>

    </SafeAreaView>

  );

}

const styles = StyleSheet.create({

  safe: {
    flex: 1,
    backgroundColor: colors.background
  },

  container: {
    padding: spacing.md,
    paddingBottom: 40
  },

  iconBox: {
    alignItems: "center",
    marginTop: spacing.md,
    marginBottom: spacing.lg
  },

  title: {
    marginTop: spacing.sm,
    marginBottom: spacing.xs,
    color: colors.primary,
    fontSize: fonts.title,
    fontFamily: "PoppinsBold"
  },

  subtitle: {
    textAlign: "center",
    color: colors.lightText,
    lineHeight: 20,
    fontSize: fonts.small,
    fontFamily: "Poppins"
  },

  card: {
    backgroundColor: colors.white,
    borderRadius: radius.large,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: "#e5e5e5",
    ...shadows.card
  },

  label: {
    marginBottom: spacing.sm,
    color: colors.text,
    fontSize: fonts.small,
    fontFamily: "PoppinsBold"
  },

  input: {
    minHeight: 160,
    backgroundColor: "#f8f8f8",
    borderWidth: 1,
    borderColor: "#e3e3e3",
    borderRadius: radius.medium,
    padding: spacing.sm,
    textAlignVertical: "top",
    color: colors.text,
    fontSize: fonts.small,
    fontFamily: "Poppins"
  },

  fotoHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: spacing.md,
    marginBottom: spacing.sm
  },

  fotoContador: {
    fontSize: 11,
    color: colors.lightText,
    fontFamily: "PoppinsBold"
  },

  fotosScroll: {
    marginBottom: spacing.sm
  },

  fotosScrollContent: {
    gap: 10,
    paddingRight: 4
  },

  fotoThumbContainer: {
    position: "relative",
    width: 90,
    height: 90
  },

  fotoThumb: {
    width: 90,
    height: 90,
    borderRadius: radius.medium,
    backgroundColor: "#f0f0f0"
  },

  fotoEliminar: {
    position: "absolute",
    top: 4,
    right: 4,
    backgroundColor: "rgba(0,0,0,0.65)",
    borderRadius: 12,
    padding: 3
  },

  fotoOpciones: {
    flexDirection: "row",
    gap: 12,
    marginBottom: spacing.sm
  },

  fotoBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 14,
    borderRadius: radius.medium,
    borderWidth: 1,
    borderColor: colors.primary,
    backgroundColor: "#f0faf2"
  },

  fotoBtnText: {
    color: colors.primary,
    fontSize: fonts.small,
    fontFamily: "PoppinsBold"
  },

  infoBox: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
    marginTop: spacing.sm,
    backgroundColor: "#eef7f0",
    borderRadius: radius.medium,
    padding: spacing.sm
  },

  infoText: {
    flex: 1,
    color: colors.text,
    lineHeight: 20,
    fontSize: 12,
    fontFamily: "Poppins"
  },

  button: {
    marginTop: spacing.lg,
    backgroundColor: colors.primary,
    paddingVertical: 15,
    borderRadius: radius.medium,
    alignItems: "center"
  },

  buttonText: {
    color: "#fff",
    fontSize: fonts.small,
    fontFamily: "PoppinsBold"
  }

});