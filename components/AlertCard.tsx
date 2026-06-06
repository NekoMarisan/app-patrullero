import {
  View,
  Text,
  StyleSheet,
  Pressable
} from "react-native";

import {
  colors
} from "../styles/colors";

import {
  fonts,
  spacing,
  radius,
  shadows
} from "../styles/theme";

export default function AlertCard({
  alerta,
  onPress
}: any){

  // COLOR DEL ESTADO

  function estadoColor(){

    switch(alerta.estado){

      case "activo":
        return "#E53935";

      case "finalizado":
        return "#43A047";

      default:
        return "#BDBDBD";

    }

  }

  // TEXTO DEL ESTADO

  function estadoTexto(){

    switch(alerta.estado){

      case "activo":
        return "Activo";

      case "finalizado":
        return "Finalizado";

      default:
        return "Pendiente";

    }

  }

  return(

    <Pressable
      style={styles.card}
      onPress={onPress}
    >

      {/* HEADER */}

      <View style={styles.header}>

        <Text
          style={styles.id}
          allowFontScaling={false}
        >
          {alerta.id}
        </Text>

        <View
          style={[
            styles.estadoBox,
            {
              backgroundColor:
                estadoColor()
            }
          ]}
        >

          <Text
            style={styles.estadoText}
            allowFontScaling={false}
          >
            {estadoTexto()}
          </Text>

        </View>

      </View>

      {/* FECHA */}

      <Text
        style={styles.fecha}
        allowFontScaling={false}
      >
        {alerta.fecha}
      </Text>

      {/* TIPO */}

      <Text
        style={styles.text}
        allowFontScaling={false}
      >

        <Text style={styles.bold}>
          Tipo:
        </Text>

        {" "}
        {alerta.tipo}

      </Text>

      {/* DESCRIPCIÓN */}

      <Text
        style={styles.text}
        allowFontScaling={false}
      >

        <Text style={styles.bold}>
          Descripción:
        </Text>

        {" "}
        {alerta.descripcion}

      </Text>

      {/* UBICACIÓN */}

      <Text
        style={styles.text}
        allowFontScaling={false}
      >

        <Text style={styles.bold}>
          Ubicación:
        </Text>

        {" "}
        {alerta.ubicacion}

      </Text>

    </Pressable>

  );

}

const styles = StyleSheet.create({

  card:{
    backgroundColor:colors.white,

    borderRadius:radius.medium,

    padding:spacing.md,

    marginBottom:spacing.md,

    borderWidth:1,

    borderColor:"#e4e4e4",

    ...shadows.card
  },

  header:{
    flexDirection:"row",

    justifyContent:"space-between",

    alignItems:"center",

    marginBottom:spacing.xs
  },

  id:{
    fontSize:fonts.small,

    color:colors.primary,

    fontFamily:"PoppinsBold"
  },

  fecha:{
    fontSize:11,

    color:colors.lightText,

    marginBottom:spacing.sm,

    fontFamily:"Poppins"
  },

  estadoBox:{
    paddingHorizontal:10,

    paddingVertical:4,

    borderRadius:20
  },

  estadoText:{
    fontSize:10,

    color:"#fff",

    fontFamily:"PoppinsBold"
  },

  text:{
    fontSize:fonts.small,

    color:colors.text,

    marginBottom:spacing.xs,

    lineHeight:18,

    fontFamily:"Poppins"
  },

  bold:{
    fontFamily:"PoppinsBold"
  }

});