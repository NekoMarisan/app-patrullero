import {
  Alert,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";

import { useEffect, useRef, useState } from "react";

import { router, useLocalSearchParams } from "expo-router";

import { WebView } from "react-native-webview";

import * as Location from "expo-location";

import AsyncStorage from "@react-native-async-storage/async-storage";

import { MaterialIcons } from "@expo/vector-icons";

import Constants from "expo-constants";

import Header from "../components/Header";

import { supabase } from "../services/supabase";

import { colors } from "../styles/colors";

import { fonts, radius, spacing } from "../styles/theme";

const ORS_KEY = Constants.expoConfig?.extra?.orsApiKey;

const ESTADO_DISPONIBLE = 1;
const ESTADO_NOTIFICADO = 2;
const ESTADO_EN_CAMINO = 3;
const ESTADO_EN_LUGAR = 4;
const ESTADO_REVISION = 5;

export default function Detalle() {
  const { id } = useLocalSearchParams();

  const [alerta, setAlerta] = useState<any>(null);
  const [asignacion, setAsignacion] = useState<any>(null);
  const [estadoId, setEstadoId] = useState(ESTADO_NOTIFICADO);
  const [cargando, setCargando] = useState(true);
  const [actualizando, setActualizando] = useState(false);

  const [miUbicacion, setMiUbicacion] = useState<{
    lat: number;
    lng: number;
  } | null>(null);
  const [ubicacionAlerta, setUbicacionAlerta] = useState<{
    lat: number;
    lng: number;
  } | null>(null);

  const [rutaCoordenadas, setRutaCoordenadas] = useState<
    { latitude: number; longitude: number }[]
  >([]);

  const locationSub = useRef<any>(null);
  const webviewRef = useRef<WebView>(null);
  const ultimaRuta = useRef<string>("");

  // ── CARGAR DATOS + SUSCRIPCIÓN TIEMPO REAL ────────────────────────────────
  useEffect(() => {
    let suscripcion: any;

    const init = async () => {
      const idPatrullero = await AsyncStorage.getItem("id_patrullero");
      if (!idPatrullero) return;

      await cargarDatos(idPatrullero);
      iniciarUbicacion();

      suscripcion = supabase
        .channel(`detalle-${idPatrullero}`)
        .on(
          "postgres_changes",
          {
            event: "UPDATE",
            schema: "public",
            table: "asignacion_patrulla",
            filter: `id_patrullero=eq.${idPatrullero}`,
          },
          (payload) => {
            const nuevoEstado = payload.new?.id_estado_asignacion;
            if (nuevoEstado === ESTADO_DISPONIBLE) {
              router.replace("/home");
              return;
            }
            setEstadoId(nuevoEstado);
            setAsignacion((prev: any) =>
              prev ? { ...prev, id_estado_asignacion: nuevoEstado } : prev,
            );
          },
        )
        .on(
          "postgres_changes",
          {
            event: "UPDATE",
            schema: "public",
            table: "patrullero",
            filter: `id_patrullero=eq.${idPatrullero}`,
          },
          (payload) => {
            const nuevoEstado = payload.new?.id_estado_patrullero;
            if (nuevoEstado === ESTADO_DISPONIBLE) router.replace("/home");
          },
        )
        .subscribe();
    };

    init();

    return () => {
      if (suscripcion) supabase.removeChannel(suscripcion);
      if (locationSub.current) locationSub.current.remove();
    };
  }, []);

  const cargarDatos = async (idPatrullero?: string) => {
    try {
      setCargando(true);
      const id = idPatrullero || (await AsyncStorage.getItem("id_patrullero"));

      const { data: asig, error } = await supabase
        .from("asignacion_patrulla")
        .select(
          `
          *,
          alerta (
            id_alerta, codigo_alerta, categoria, descripcion, ubicacion, fecha_hora, prioridad,
            usuario_ciudadano ( nombre_completo, celular )
          )
        `,
        )
        .eq("id_patrullero", id)
        .neq("id_estado_asignacion", ESTADO_DISPONIBLE)
        .order("fecha_asignacion", { ascending: false })
        .limit(1)
        .single();

      if (error || !asig) {
        setCargando(false);
        return;
      }

      setAsignacion(asig);
      setAlerta(asig.alerta);
      setEstadoId(asig.id_estado_asignacion || ESTADO_NOTIFICADO);

      if (asig.alerta?.ubicacion) {
        const partes = asig.alerta.ubicacion.split(",");
        if (partes.length === 2) {
          setUbicacionAlerta({
            lat: parseFloat(partes[0].trim()),
            lng: parseFloat(partes[1].trim()),
          });
        }
      }
    } catch (e) {
      console.log(e);
    } finally {
      setCargando(false);
    }
  };

  // ── RUTA POR CALLES (OpenRouteService) ────────────────────────────────────
  const obtenerRuta = async (
    origen: { lat: number; lng: number },
    destino: { lat: number; lng: number },
  ) => {
    const key = `${origen.lat.toFixed(4)},${origen.lng.toFixed(4)}`;
    if (key === ultimaRuta.current) return;
    ultimaRuta.current = key;

    try {
      const url =
        `https://api.openrouteservice.org/v2/directions/driving-car` +
        `?api_key=${ORS_KEY}&start=${origen.lng},${origen.lat}&end=${destino.lng},${destino.lat}`;

      const res = await fetch(url);
      const data = await res.json();

      if (data.features && data.features.length > 0) {
        const coords = data.features[0].geometry.coordinates;
        const puntos = coords.map(([lng, lat]: number[]) => ({
          latitude: lat,
          longitude: lng,
        }));
        setRutaCoordenadas(puntos);
      }
    } catch (e) {
      console.log("Error ruta ORS:", e);
      if (destino) {
        setRutaCoordenadas([
          { latitude: origen.lat, longitude: origen.lng },
          { latitude: destino.lat, longitude: destino.lng },
        ]);
      }
    }
  };

  // ── UBICACIÓN EN TIEMPO REAL ───────────────────────────────────────────────
  const iniciarUbicacion = async () => {
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== "granted") {
      Alert.alert(
        "Permiso requerido",
        "Necesitamos tu ubicación para mostrarla a la central",
      );
      return;
    }

    const pos = await Location.getCurrentPositionAsync({});
    const coords = { lat: pos.coords.latitude, lng: pos.coords.longitude };
    setMiUbicacion(coords);
    actualizarUbicacionSupabase(coords);

    locationSub.current = await Location.watchPositionAsync(
      {
        accuracy: Location.Accuracy.High,
        timeInterval: 5000,
        distanceInterval: 10,
      },
      (nuevaPos) => {
        const nuevaCoords = {
          lat: nuevaPos.coords.latitude,
          lng: nuevaPos.coords.longitude,
        };
        setMiUbicacion(nuevaCoords);
        actualizarUbicacionSupabase(nuevaCoords);

        setUbicacionAlerta((prev) => {
          if (prev) obtenerRuta(nuevaCoords, prev);
          return prev;
        });
      },
    );
  };

  useEffect(() => {
    if (miUbicacion && ubicacionAlerta)
      obtenerRuta(miUbicacion, ubicacionAlerta);
  }, [miUbicacion, ubicacionAlerta]);

  const actualizarUbicacionSupabase = async (coords: {
    lat: number;
    lng: number;
  }) => {
    const idPatrullero = await AsyncStorage.getItem("id_patrullero");
    await supabase
      .from("patrullero")
      .update({ ubicacion_actual: `${coords.lat}, ${coords.lng}` })
      .eq("id_patrullero", idPatrullero);
  };

  // ── ACTUALIZAR MAPA (WebView) CADA VEZ QUE CAMBIAN LAS COORDENADAS ─────────
  useEffect(() => {
    if (!webviewRef.current) return;

    const script = `
      if (window.actualizarMapa) {
        window.actualizarMapa(
          ${miUbicacion ? `{lat:${miUbicacion.lat}, lng:${miUbicacion.lng}}` : "null"},
          ${ubicacionAlerta ? `{lat:${ubicacionAlerta.lat}, lng:${ubicacionAlerta.lng}}` : "null"},
          ${JSON.stringify(rutaCoordenadas.map((p) => [p.latitude, p.longitude]))}
        );
      }
      true;
    `;
    webviewRef.current.injectJavaScript(script);
  }, [miUbicacion, ubicacionAlerta, rutaCoordenadas]);

  // ── CAMBIAR ESTADO ─────────────────────────────────────────────────────────
  const cambiarEstado = async (nuevoEstadoId: number) => {
    if (!asignacion) return;
    try {
      setActualizando(true);

      const { error } = await supabase
        .from("asignacion_patrulla")
        .update({ id_estado_asignacion: nuevoEstadoId })
        .eq("id_asignacion", asignacion.id_asignacion);

      if (error) {
        Alert.alert("Error", "No se pudo actualizar el estado");
        return;
      }

      const idPatrullero = await AsyncStorage.getItem("id_patrullero");
      await supabase
        .from("patrullero")
        .update({ id_estado_patrullero: nuevoEstadoId })
        .eq("id_patrullero", idPatrullero);

      const textoEstadoLog: Record<number, string> = {
        3: "EN CAMINO",
        4: "EN EL LUGAR",
      };
      const { data: pat } = await supabase
        .from("patrullero")
        .select("id_oficial")
        .eq("id_patrullero", Number(idPatrullero))
        .single();

      if (textoEstadoLog[nuevoEstadoId] && pat?.id_oficial) {
        await supabase.from("log_actividad").insert([
          {
            id_oficial: pat.id_oficial,
            id_alerta: alerta?.id_alerta,
            accion: textoEstadoLog[nuevoEstadoId],
            descripcion: `Patrullero marcó estado: ${textoEstadoLog[nuevoEstadoId]} — Caso: ${alerta?.codigo_alerta || alerta?.id_alerta}`,
          },
        ]);
      }

      setEstadoId(nuevoEstadoId);
    } catch (e) {
      console.log(e);
    } finally {
      setActualizando(false);
    }
  };

  // ── ABRIR RUTA EXTERNA ─────────────────────────────────────────────────────
  const abrirRuta = () => {
    if (!ubicacionAlerta) return;
    Linking.openURL(
      `https://www.google.com/maps/dir/?api=1&destination=${ubicacionAlerta.lat},${ubicacionAlerta.lng}`,
    );
  };

  const irAInforme = () => {
    router.push({
      pathname: "/informe",
      params: {
        id_asignacion: asignacion?.id_asignacion,
        id_alerta: alerta?.id_alerta,
        codigo: alerta?.codigo_alerta,
      },
    });
  };

  // ── BOTONES SEGÚN ESTADO ───────────────────────────────────────────────────
  const renderBotones = () => {
    if (estadoId === ESTADO_NOTIFICADO) {
      return (
        <Pressable
          style={[styles.btn, { backgroundColor: "#1565C0" }]}
          onPress={() => cambiarEstado(ESTADO_EN_CAMINO)}
          disabled={actualizando}
        >
          <MaterialIcons name="directions-car" size={20} color="#fff" />
          <Text style={styles.btnText} allowFontScaling={false}>
            {actualizando ? "ACTUALIZANDO..." : "EN CAMINO"}
          </Text>
        </Pressable>
      );
    }
    if (estadoId === ESTADO_EN_CAMINO) {
      return (
        <Pressable
          style={[styles.btn, { backgroundColor: "#EF6C00" }]}
          onPress={() => cambiarEstado(ESTADO_EN_LUGAR)}
          disabled={actualizando}
        >
          <MaterialIcons name="place" size={20} color="#fff" />
          <Text style={styles.btnText} allowFontScaling={false}>
            {actualizando ? "ACTUALIZANDO..." : "EN EL LUGAR"}
          </Text>
        </Pressable>
      );
    }
    if (estadoId === ESTADO_EN_LUGAR) {
      return (
        <Pressable
          style={[styles.btn, { backgroundColor: colors.primary }]}
          onPress={irAInforme}
        >
          <MaterialIcons name="assignment" size={20} color="#fff" />
          <Text style={styles.btnText} allowFontScaling={false}>
            ENVIAR INFORME
          </Text>
        </Pressable>
      );
    }
    if (estadoId === ESTADO_REVISION) {
      return (
        <View style={[styles.btn, { backgroundColor: "#7B1FA2" }]}>
          <MaterialIcons name="hourglass-top" size={20} color="#fff" />
          <Text style={styles.btnText} allowFontScaling={false}>
            ESPERANDO REVISIÓN DEL DESPACHADOR...
          </Text>
        </View>
      );
    }
    return null;
  };

  const colorEstado = () => {
    if (estadoId === ESTADO_NOTIFICADO)
      return { bg: "#FFF3E0", text: "#5d4300" };
    if (estadoId === ESTADO_EN_CAMINO)
      return { bg: "#E3F2FD", text: "#0D47A1" };
    if (estadoId === ESTADO_EN_LUGAR) return { bg: "#E8F5E9", text: "#1B5E20" };
    if (estadoId === ESTADO_REVISION) return { bg: "#F3E5F5", text: "#4A148C" };
    return { bg: "#F5F5F5", text: "#666" };
  };

  const textoEstado = () => {
    if (estadoId === ESTADO_NOTIFICADO) return "ALERTA NOTIFICADA";
    if (estadoId === ESTADO_EN_CAMINO) return "EN CAMINO";
    if (estadoId === ESTADO_EN_LUGAR) return "EN EL LUGAR";
    if (estadoId === ESTADO_REVISION) return "EN REVISIÓN";
    return "—";
  };

  // ── LOADING ────────────────────────────────────────────────────────────────
  if (cargando) {
    return (
      <View style={styles.container}>
        <Header title="DETALLE ALERTA" />
        <View style={styles.center}>
          <Text style={styles.loadingText} allowFontScaling={false}>
            Cargando...
          </Text>
        </View>
      </View>
    );
  }

  if (!alerta) {
    return (
      <View style={styles.container}>
        <Header title="DETALLE ALERTA" back />
        <View style={styles.center}>
          <MaterialIcons name="check-circle" size={60} color={colors.primary} />
          <Text style={styles.emptyText} allowFontScaling={false}>
            No hay alerta activa
          </Text>
        </View>
      </View>
    );
  }

  const fecha = alerta.fecha_hora
    ? new Date(alerta.fecha_hora).toLocaleString("es-BO")
    : "—";

  // Coordenadas iniciales para centrar el mapa
  const centerLat = ubicacionAlerta?.lat ?? -17.3895;
  const centerLng = ubicacionAlerta?.lng ?? -66.1568;

  // ── HTML DEL MAPA (Leaflet + OpenStreetMap, sin API key) ───────────────────
  const mapaHtml = `
<!DOCTYPE html>
<html>
<head>
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
  <style>
    html, body, #map { height: 100%; margin: 0; padding: 0; }
    .leaflet-control-attribution { font-size: 9px; }
  </style>
</head>
<body>
  <div id="map"></div>
  <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
  <script>
    var map = L.map('map').setView([${centerLat}, ${centerLng}], 15);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors'
    }).addTo(map);

    var iconAlerta = L.icon({
      iconUrl: 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-red.png',
      iconSize: [25, 41], iconAnchor: [12, 41]
    });
    var iconPatrullero = L.icon({
      iconUrl: 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-green.png',
      iconSize: [25, 41], iconAnchor: [12, 41]
    });

    var markerAlerta = null;
    var markerPatrullero = null;
    var rutaLine = null;

    window.actualizarMapa = function(miUbicacion, ubicacionAlerta, ruta) {
      if (ubicacionAlerta) {
        if (!markerAlerta) {
          markerAlerta = L.marker([ubicacionAlerta.lat, ubicacionAlerta.lng], { icon: iconAlerta })
            .addTo(map).bindPopup('Lugar del hecho');
        } else {
          markerAlerta.setLatLng([ubicacionAlerta.lat, ubicacionAlerta.lng]);
        }
      }

      if (miUbicacion) {
        if (!markerPatrullero) {
          markerPatrullero = L.marker([miUbicacion.lat, miUbicacion.lng], { icon: iconPatrullero })
            .addTo(map).bindPopup('Mi ubicación');
        } else {
          markerPatrullero.setLatLng([miUbicacion.lat, miUbicacion.lng]);
        }
      }

      if (ruta && ruta.length > 1) {
        if (rutaLine) map.removeLayer(rutaLine);
        rutaLine = L.polyline(ruta, { color: '#0b5f1b', weight: 4 }).addTo(map);

        // Ajustar el mapa para mostrar ambos puntos y la ruta
        var bounds = L.latLngBounds(ruta);
        map.fitBounds(bounds, { padding: [40, 40] });
      } else if (miUbicacion && ubicacionAlerta) {
        var bounds = L.latLngBounds([
          [miUbicacion.lat, miUbicacion.lng],
          [ubicacionAlerta.lat, ubicacionAlerta.lng]
        ]);
        map.fitBounds(bounds, { padding: [40, 40] });
      }
    };

    // Estado inicial
    window.actualizarMapa(
      ${miUbicacion ? `{lat:${miUbicacion.lat}, lng:${miUbicacion.lng}}` : "null"},
      ${ubicacionAlerta ? `{lat:${ubicacionAlerta.lat}, lng:${ubicacionAlerta.lng}}` : "null"},
      ${JSON.stringify(rutaCoordenadas.map((p) => [p.latitude, p.longitude]))}
    );
  </script>
</body>
</html>
  `;

  return (
    <View style={styles.container}>
      <Header title={`ALERTA ${alerta.codigo_alerta || alerta.id_alerta}`} />

      {/* MAPA — Leaflet + OpenStreetMap, sin API key ni tarjeta */}
      <View style={styles.map}>
        <WebView
          ref={webviewRef}
          originWhitelist={["*"]}
          source={{ html: mapaHtml }}
          style={{ flex: 1 }}
          javaScriptEnabled
          domStorageEnabled
        />
      </View>

      <ScrollView
        style={styles.content}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 40 }}
      >
        {/* BADGE ESTADO */}
        <View
          style={[styles.statusBadge, { backgroundColor: colorEstado().bg }]}
        >
          <Text
            style={[styles.statusText, { color: colorEstado().text }]}
            allowFontScaling={false}
          >
            {textoEstado()}
          </Text>
        </View>

        {/* CARD */}
        <View style={styles.card}>
          <Text style={styles.codigo} allowFontScaling={false}>
            {alerta.codigo_alerta}
          </Text>
          <Text style={styles.fecha} allowFontScaling={false}>
            {fecha}
          </Text>

          <View style={styles.row}>
            <MaterialIcons name="warning" size={20} color={colors.primary} />
            <Text style={styles.info} allowFontScaling={false}>
              <Text style={styles.bold}>Categoría: </Text>
              {alerta.categoria}
            </Text>
          </View>

          <View style={styles.row}>
            <MaterialIcons
              name="location-on"
              size={20}
              color={colors.primary}
            />
            <Text style={styles.info} allowFontScaling={false}>
              <Text style={styles.bold}>Coordenadas: </Text>
              {alerta.ubicacion || "Sin ubicación"}
            </Text>
          </View>

          <View style={styles.rowStart}>
            <MaterialIcons
              name="description"
              size={20}
              color={colors.primary}
            />
            <Text style={styles.info} allowFontScaling={false}>
              <Text style={styles.bold}>Descripción: </Text>
              {alerta.descripcion}
            </Text>
          </View>

          {alerta.usuario_ciudadano && (
            <View style={styles.row}>
              <MaterialIcons name="person" size={20} color={colors.primary} />
              <Text style={styles.info} allowFontScaling={false}>
                <Text style={styles.bold}>Ciudadano: </Text>
                {alerta.usuario_ciudadano.nombre_completo}
              </Text>
            </View>
          )}

          <View style={styles.row}>
            <MaterialIcons name="flag" size={20} color={colors.primary} />
            <Text style={styles.info} allowFontScaling={false}>
              <Text style={styles.bold}>Prioridad: </Text>
              {alerta.prioridad}
            </Text>
          </View>

          <Pressable style={styles.routeButton} onPress={abrirRuta}>
            <MaterialIcons name="directions" size={20} color="#fff" />
            <Text style={styles.routeText} allowFontScaling={false}>
              ABRIR RUTA EN GOOGLE MAPS
            </Text>
          </Pressable>
        </View>

        {/* ACCIONES */}
        <View style={styles.actions}>{renderBotones()}</View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  map: { width: "100%", height: 280 },
  content: { flex: 1, padding: spacing.md },
  center: { flex: 1, justifyContent: "center", alignItems: "center" },
  loadingText: {
    color: colors.lightText,
    fontSize: fonts.small,
    fontFamily: "Poppins",
  },
  emptyText: {
    marginTop: 15,
    color: colors.lightText,
    fontSize: fonts.small,
    fontFamily: "Poppins",
  },
  statusBadge: {
    alignSelf: "flex-start",
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 20,
    marginBottom: spacing.md,
  },
  statusText: { fontSize: 12, fontFamily: "PoppinsBold" },
  card: {
    backgroundColor: colors.white,
    borderRadius: radius.large,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: "#e5e5e5",
  },
  codigo: {
    fontSize: 20,
    color: colors.primary,
    marginBottom: 4,
    fontFamily: "PoppinsBold",
  },
  fecha: {
    color: colors.lightText,
    marginBottom: spacing.md,
    fontSize: fonts.small,
    fontFamily: "Poppins",
  },
  row: { flexDirection: "row", alignItems: "center", marginBottom: 14 },
  rowStart: {
    flexDirection: "row",
    alignItems: "flex-start",
    marginBottom: 14,
  },
  info: {
    flex: 1,
    marginLeft: 10,
    color: colors.text,
    lineHeight: 22,
    fontSize: fonts.small,
    fontFamily: "Poppins",
  },
  bold: { fontFamily: "PoppinsBold" },
  routeButton: {
    backgroundColor: colors.primary,
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    paddingVertical: 14,
    borderRadius: 12,
    marginTop: spacing.sm,
    gap: 10,
  },
  routeText: {
    color: "#fff",
    fontSize: fonts.small,
    fontFamily: "PoppinsBold",
  },
  actions: { marginTop: spacing.lg, gap: 12 },
  btn: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    paddingVertical: 15,
    borderRadius: 12,
    gap: 10,
  },
  btnText: { color: "#fff", fontSize: fonts.small, fontFamily: "PoppinsBold" },
});
