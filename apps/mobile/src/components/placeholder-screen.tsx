import { SafeAreaView } from "react-native-safe-area-context";

import { ThemedText } from "@/components/themed-text";
import { ThemedView } from "@/components/themed-view";

export function PlaceholderScreen({ title }: { title: string }) {
  return (
    <ThemedView style={{ flex: 1 }}>
      <SafeAreaView
        style={{ flex: 1, alignItems: "center", justifyContent: "center" }}
      >
        <ThemedText type="title">{title}</ThemedText>
      </SafeAreaView>
    </ThemedView>
  );
}
