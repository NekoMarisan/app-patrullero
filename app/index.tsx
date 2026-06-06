import AsyncStorage from "@react-native-async-storage/async-storage";
import { router } from "expo-router";
import { useEffect } from "react";
import {
  ActivityIndicator,
  View
} from "react-native";

export default function Index(){

  useEffect(() => {
    verificarSesion();
  }, []);

  const verificarSesion = async () => {

    const id_oficial =
      await AsyncStorage.getItem("id_oficial");

    if(id_oficial){

      router.replace("/home");

    } else {

      router.replace("/login");

    }

  };

  return(

    <View
      style={{
        flex:1,
        justifyContent:"center",
        alignItems:"center"
      }}
    >

      <ActivityIndicator size="large" />

    </View>

  );

}