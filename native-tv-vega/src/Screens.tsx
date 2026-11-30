import { TVFocusGuideView } from "@amazon-devices/react-native-kepler";
import React, { useMemo, useState } from "react";
import { Image, StyleSheet, Text, TouchableOpacity, useWindowDimensions, View } from "react-native";
import logo from "../assets/image/htc_logo.png";

// "Can't connect." and the Menu, matching the Fire OS app (native-tv/app/src/main/res, lib/venueScreenBrand.ts).

export const CANVAS = "#020617";

const useStyles = () => {
  const { width } = useWindowDimensions();
  return useMemo(() => createStyles(width / DESIGN_WIDTH), [width]);
};

type ButtonProps = { label: string; onPress: () => void; preferred?: boolean };

const TvButton = ({ label, onPress, preferred = false }: ButtonProps) => {
  const [focused, setFocused] = useState(false);
  const styles = useStyles();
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
  <TVFocusGuideView autoFocus trapFocusUp trapFocusDown trapFocusLeft trapFocusRight style={useStyles().overlay}>
    {children}
  </TVFocusGuideView>
);

export const OfflineScreen = ({ onRetry }: { onRetry: () => void }) => {
  const styles = useStyles();
  return (
    <TrappedOverlay>
      <Image source={logo} style={styles.logo} />
      <Text style={styles.title}>Can't connect.</Text>
      <TvButton label="Retry" onPress={onRetry} preferred />
    </TrappedOverlay>
  );
};

export const MenuScreen = ({ onChangeVenue, onReload }: { onChangeVenue: () => void; onReload: () => void }) => (
  <TrappedOverlay>
    <View style={useStyles().menu}>
      <TvButton label="Change venue" onPress={onChangeVenue} preferred />
      <TvButton label="Reload" onPress={onReload} />
    </View>
  </TrappedOverlay>
);

/** Sizes are drawn for a 1920-wide screen; the layout width depends on the device's density (960 on the Virtual Device). */
const DESIGN_WIDTH = 1920;

const createStyles = (unit: number) => StyleSheet.create({
  overlay: { ...StyleSheet.absoluteFillObject, alignItems: "center", justifyContent: "center", backgroundColor: CANVAS },
  logo: { width: 280 * unit, height: 280 * unit, resizeMode: "contain" },
  title: { color: "#f8fafc", fontSize: 80 * unit, fontWeight: "700", marginTop: 56 * unit, marginBottom: 72 * unit },
  menu: { gap: 32 * unit },
  button: {
    alignItems: "center",
    backgroundColor: "#0f172a",
    borderColor: "#334155",
    borderRadius: 999,
    borderWidth: 8 * unit,
    minWidth: 400 * unit,
    paddingHorizontal: 80 * unit,
    paddingVertical: 28 * unit,
  },
  buttonFocused: { borderColor: "#06b6d4" },
  buttonText: { color: "#f8fafc", fontSize: 48 * unit, fontWeight: "700" },
});
