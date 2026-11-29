import { TVFocusGuideView } from "@amazon-devices/react-native-kepler";
import React, { useState } from "react";
import { Image, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import logo from "../assets/image/htc_logo.png";

// "Can't connect." and the Menu, matching the Fire OS app (native-tv/app/src/main/res, lib/venueScreenBrand.ts).

export const CANVAS = "#020617";

type ButtonProps = { label: string; onPress: () => void; preferred?: boolean };

const TvButton = ({ label, onPress, preferred = false }: ButtonProps) => {
  const [focused, setFocused] = useState(false);
  return (
    <TouchableOpacity
      accessibilityRole="button"
      activeOpacity={1}
      hasTVPreferredFocus={preferred}
      onPress={onPress}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      style={[styles.button, focused && styles.buttonFocused]}
    >
      <Text style={styles.buttonText}>{label}</Text>
    </TouchableOpacity>
  );
};

const TrappedOverlay = ({ children }: { children: React.ReactNode }) => (
  <TVFocusGuideView autoFocus trapFocusUp trapFocusDown trapFocusLeft trapFocusRight style={styles.overlay}>
    {children}
  </TVFocusGuideView>
);

export const OfflineScreen = ({ onRetry }: { onRetry: () => void }) => (
  <TrappedOverlay>
    <Image source={logo} style={styles.logo} />
    <Text style={styles.title}>Can't connect.</Text>
    <TvButton label="Retry" onPress={onRetry} preferred />
  </TrappedOverlay>
);

export const MenuScreen = ({ onChangeVenue, onReload }: { onChangeVenue: () => void; onReload: () => void }) => (
  <TrappedOverlay>
    <View style={styles.menu}>
      <TvButton label="Change venue" onPress={onChangeVenue} preferred />
      <TvButton label="Reload" onPress={onReload} />
    </View>
  </TrappedOverlay>
);

const styles = StyleSheet.create({
  overlay: { ...StyleSheet.absoluteFillObject, alignItems: "center", justifyContent: "center", backgroundColor: CANVAS },
  logo: { width: 280, height: 280, resizeMode: "contain" },
  title: { color: "#f8fafc", fontSize: 80, fontWeight: "700", marginTop: 56, marginBottom: 72 },
  menu: { gap: 32 },
  button: {
    alignItems: "center",
    backgroundColor: "#0f172a",
    borderColor: "#334155",
    borderRadius: 999,
    borderWidth: 8,
    minWidth: 400,
    paddingHorizontal: 80,
    paddingVertical: 28,
  },
  buttonFocused: { borderColor: "#06b6d4" },
  buttonText: { color: "#f8fafc", fontSize: 48, fontWeight: "700" },
});
