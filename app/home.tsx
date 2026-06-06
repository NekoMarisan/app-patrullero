import {
  View,
  ScrollView,
  StyleSheet,
  Text,
  Pressable,
  Alert
} from "react-native";

import {
  useEffect,
  useState
} from "react";

import { router } from "expo-router";

import AsyncStorage from "@react-native-async-storage/async-storage";

import { MaterialIcons } from "@expo/vector-icons";

import Header from "../components/Header";

import AlertCard from "../components/AlertCard";

import { supabase } from "../services/supabase";

import { colors } from "../styles/colors";

import {
  fonts,
  spacing
} from "../styles/theme";

export default function Home() {

  const [filtro, setFiltro]             = useState("activo");
  const [asignaciones, setAsignaciones] = useState<any[]>([]);
  const [cargando, setCargando]         = useState(true);
  const [nombre, setNombre]             = useState("");

  // ── CARGAR DATOS ───────────────────────────────────────────────────────────

  useEffect(() => {

    cargarNombre();

    // Iniciamos con async para tener el idPatrullero antes de suscribir
    const init = async () => {

      const idPatrullero = await AsyncStorage.getItem("id_patrullero");
      if (!idPatrullero) return;

      await cargarAsignaciones(idPatrullero);

      // TIEMPO REAL — filtrado solo para este patrullero
      const suscripcion = supabase
        .channel(`home-${idPatrullero}`)
        .on(
          "postgres_changes",
          {
            event:  "*",
            schema: "public",
            table:  "asignacion_patrulla",
            filter: `id_patrullero=eq.${idPatrullero}`
          },
          () => { cargarAsignaciones(idPatrullero); }
        )
        .on(
          // Cuando el despachador libera al patrullero (estado → 1)
          "postgres_changes",
          {
            event:  "UPDATE",
            schema: "public",
            table:  "patrullero",
            filter: `id_patrullero=eq.${idPatrullero}`
          },
          () => { cargarAsignaciones(idPatrullero); }
        )
        .subscribe();

      return () => { supabase.removeChannel(suscripcion); };

    };

    // Guardar el cleanup que devuelve init
    let cleanup: (() => void) | undefined;
    init().then(fn => { cleanup = fn; });

    return () => { cleanup?.(); };

  }, []);

  const cargarNombre = async () => {
    const n = await AsyncStorage.getItem("nombre_oficial");
    if (n) setNombre(n);
  };

  // Acepta idPatrullero como parámetro para no depender de AsyncStorage en cada llamada
  const cargarAsignaciones = async (idPatrullero?: string) => {

    try {

      setCargando(true);

      const id = idPatrullero || await AsyncStorage.getItem("id_patrullero");

      const { data, error } = await supabase
        .from("asignacion_patrulla")
        .select(`
          *,
          alerta (
            id_alerta,
            codigo_alerta,
            categoria,
            descripcion,
            ubicacion,
            fecha_hora,
            prioridad
          )
        `)
        .eq("id_patrullero", id)
        .order("fecha_asignacion", { ascending: false });

      if (error) {
        console.error(error);
        return;
      }

      setAsignaciones(data || []);

    } catch (error) {

      console.log(error);

    } finally {

      setCargando(false);

    }

  };

  // ── CERRAR SESIÓN ──────────────────────────────────────────────────────────

  const cerrarSesion = async () => {

    try {

      const idPatrullero = await AsyncStorage.getItem("id_patrullero");
      const idOficial    = await AsyncStorage.getItem("id_oficial");

      if (idPatrullero) {
        await supabase
          .from("patrullero")
          .update({ estado: false })
          .eq("id_patrullero", idPatrullero);
      }

      if (idOficial) {
        await supabase
          .from("oficial")
          .update({ estado: false })
          .eq("id_oficial", idOficial);
      }

      await AsyncStorage.multiRemove([
        "id_oficial",
        "id_patrullero",
        "nombre_oficial",
        "placa",
        "rol"
      ]);

      router.replace("/login");

    } catch (error) {

      console.log(error);
      Alert.alert("Error", "No se pudo cerrar sesión correctamente");

    }

  };

  // ── FILTRADO ───────────────────────────────────────────────────────────────

  const esActiva     = (a: any) => a.id_estado_asignacion !== 1;
  const esFinalizada = (a: any) => a.id_estado_asignacion === 1;

  const datosFiltrados = asignaciones.filter((a) => {
    if (filtro === "activo")     return esActiva(a);
    if (filtro === "finalizado") return esFinalizada(a);
    return true;
  });

  const alertasActivas = asignaciones.filter(esActiva);

  // ── TRANSFORMAR PARA AlertCard ─────────────────────────────────────────────

  const transformar = (asig: any) => ({
    id:          asig.alerta?.codigo_alerta || asig.id_asignacion,
    tipo:        asig.alerta?.categoria     || "Alerta",
    descripcion: asig.alerta?.descripcion   || "",
    ubicacion:   asig.alerta?.ubicacion     || "Sin ubicación",
    fecha:       asig.alerta?.fecha_hora
                   ? new Date(asig.alerta.fecha_hora).toLocaleString("es-BO")
                   : "—",
    estado:      esActiva(asig) ? "activo" : "finalizado",
    prioridad:   asig.alerta?.prioridad || "Media"
  });

  // ── RENDER ─────────────────────────────────────────────────────────────────

  return (

    <View style={styles.container}>

      {/* HEADER CON LOGOUT */}
      <View style={styles.headerContainer}>
        <Header title="ALERTAS ASIGNADAS" />
        <Pressable style={styles.logout} onPress={cerrarSesion}>
          <MaterialIcons name="logout" size={22} color="#fff" />
        </Pressable>
      </View>

      {/* SALUDO */}
      {nombre ? (
        <View style={styles.saludoBox}>
          <Text style={styles.saludo} allowFontScaling={false}>
            Bienvenido, {nombre.split(" ")[0]}
          </Text>
          {alertasActivas.length > 0 && (
            <View style={styles.alertaBadge}>
              <Text style={styles.alertaBadgeText} allowFontScaling={false}>
                {alertasActivas.length} ALERTA
                {alertasActivas.length > 1 ? "S" : ""}{" "}
                ACTIVA{alertasActivas.length > 1 ? "S" : ""}
              </Text>
            </View>
          )}
        </View>
      ) : null}

      {/* FILTROS */}
      <View style={styles.filtersContainer}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filters}
        >
          <FilterButton text="Todas"      active={filtro === "todas"}      onPress={() => setFiltro("todas")} />
          <FilterButton text="Activo"     active={filtro === "activo"}     onPress={() => setFiltro("activo")} />
          <FilterButton text="Finalizado" active={filtro === "finalizado"} onPress={() => setFiltro("finalizado")} />
        </ScrollView>
      </View>

      {/* LISTA */}
      <ScrollView
        style={styles.list}
        contentContainerStyle={{ paddingBottom: 40 }}
        showsVerticalScrollIndicator={false}
      >
        {cargando && (
          <View style={styles.empty}>
            <Text style={styles.emptyText} allowFontScaling={false}>Cargando...</Text>
          </View>
        )}

        {!cargando && datosFiltrados.map((item) => (
          <AlertCard
            key={item.id_asignacion}
            alerta={transformar(item)}
            onPress={() => {
              if (esActiva(item)) {
                router.push("/detalle");
              }
            }}
          />
        ))}

        {!cargando && datosFiltrados.length === 0 && (
          <View style={styles.empty}>
            <MaterialIcons name="check-circle" size={60} color={colors.primary} />
            <Text style={styles.emptyText} allowFontScaling={false}>
              No hay alertas disponibles
            </Text>
          </View>
        )}
      </ScrollView>

    </View>

  );

}

// ── FILTRO BUTTON ──────────────────────────────────────────────────────────

function FilterButton({ text, active, onPress }: any) {
  return (
    <Pressable
      style={[styles.filter, active && styles.filterActive]}
      onPress={onPress}
    >
      <Text
        style={[styles.filterText, active && styles.filterTextActive]}
        allowFontScaling={false}
      >
        {text}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({

  container: {
    flex: 1,
    backgroundColor: colors.background
  },

  headerContainer: {
    position: "relative"
  },

  logout: {
    position: "absolute",
    right: 18,
    bottom: 17,
    zIndex: 10
  },

  saludoBox: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    backgroundColor: colors.white,
    borderBottomWidth: 1,
    borderBottomColor: "#f0f0f0"
  },

  saludo: {
    fontSize: fonts.small,
    color: colors.text,
    fontFamily: "PoppinsBold"
  },

  alertaBadge: {
    backgroundColor: "#FFECB3",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 20
  },

  alertaBadgeText: {
    fontSize: 10,
    color: "#5d4300",
    fontFamily: "PoppinsBold"
  },

  filtersContainer: {
    backgroundColor: colors.white,
    borderBottomWidth: 1,
    borderBottomColor: "#e5e5e5"
  },

  filters: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.sm,
    gap: 10
  },

  filter: {
    paddingVertical: 7,
    paddingHorizontal: 16,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.primary,
    backgroundColor: colors.white
  },

  filterActive: {
    backgroundColor: colors.primary
  },

  filterText: {
    color: colors.primary,
    fontSize: fonts.small,
    fontFamily: "Poppins"
  },

  filterTextActive: {
    color: colors.white,
    fontFamily: "PoppinsBold"
  },

  list: {
    paddingHorizontal: spacing.sm,
    paddingTop: spacing.sm
  },

  empty: {
    marginTop: 80,
    alignItems: "center",
    justifyContent: "center"
  },

  emptyText: {
    marginTop: 15,
    color: colors.lightText,
    fontSize: fonts.small,
    fontFamily: "Poppins"
  }

});