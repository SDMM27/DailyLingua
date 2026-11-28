import { LANGUAGE_CODES, languageInfo } from "@dailylingua/core";
import { ScrollView, StyleSheet, Text, View } from "react-native";

/** Proves the domain code is shared: the list comes from the registry of `@dailylingua/core`. */
export default function LanguagesScreen() {
  return (
    <ScrollView contentContainerStyle={styles.content}>
      <Text style={styles.title}>Langues disponibles</Text>
      {LANGUAGE_CODES.map((code) => {
        const info = languageInfo(code);
        return (
          <View key={code} style={styles.row}>
            <Text style={styles.name}>{info.nativeName}</Text>
            <Text style={styles.greeting}>{info.greeting}</Text>
          </View>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: 24, gap: 12 },
  title: { fontSize: 24, fontWeight: "600", marginBottom: 8 },
  row: { gap: 2 },
  name: { fontSize: 18 },
  greeting: { fontSize: 16, color: "#666" },
});
