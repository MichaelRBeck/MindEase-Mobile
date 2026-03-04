import React from "react";
import { useFonts } from "expo-font";
import { Nunito_400Regular, Nunito_500Medium, Nunito_700Bold } from "@expo-google-fonts/nunito";
import AppNavigator from "./src/navigation/AppNavigator";
import { PreferencesProvider } from "./src/ui/preferences";
import { ActivityIndicator, View } from "react-native";

export default function App() {
  const [loaded] = useFonts({
    Nunito_400Regular,
    Nunito_500Medium,
    Nunito_700Bold,
  });

  if (!loaded) {
    return (
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
        <ActivityIndicator />
      </View>
    );
  }

  return (
    <PreferencesProvider>
      <AppNavigator />
    </PreferencesProvider>
  );
}