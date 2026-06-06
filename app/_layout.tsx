import { Stack } from "expo-router";
import { useFonts } from "expo-font";
import {
  ActivityIndicator,
  View
} from "react-native";

export default function Layout(){

  const [fontsLoaded] = useFonts({

    Poppins:
      require("../assets/fonts/Poppins-Regular.ttf"),

    PoppinsBold:
      require("../assets/fonts/Poppins-Bold.ttf")

  });

  if(!fontsLoaded){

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

  return <Stack screenOptions={{ headerShown:false }} />;

}