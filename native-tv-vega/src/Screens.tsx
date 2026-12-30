import { TVFocusGuideView } from "@amazon-devices/react-native-kepler";
import React, { useEffect, useMemo, useState } from "react";
import { Animated, Image, StyleSheet, Text, TouchableOpacity, useWindowDimensions, View } from "react-native";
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

/** `fadeInMs`: it takes over from the logo reveal. 0 shows it at once. */
export const OfflineScreen = ({ onRetry, fadeInMs }: { onRetry: () => void; fadeInMs: number }) => {
  const styles = useStyles();
  const [fade] = useState(() => new Animated.Value(fadeInMs > 0 ? 0 : 1));
  useEffect(() => {
    // Mounted once per showing, so only the first value counts.
    if (fadeInMs > 0) Animated.timing(fade, { toValue: 1, duration: fadeInMs, useNativeDriver: true }).start();
  }, []);
  return (
    <Animated.View style={[styles.fill, { opacity: fade }]}>
      <TrappedOverlay>
        <Image source={logo} style={styles.logo} />
        <Text style={styles.title}>Can't connect.</Text>
        <TvButton label="Retry" onPress={onRetry} preferred />
      </TrappedOverlay>
    </Animated.View>
  );
};

/** Holds the remote's focus while the logo reveal is up: Vega hands a button to whatever is focused, so not the page. */
export const FocusCatcher = () => (
  <TVFocusGuideView autoFocus trapFocusUp trapFocusDown trapFocusLeft trapFocusRight style={useStyles().fill}>
    <TouchableOpacity activeOpacity={1} hasTVPreferredFocus accessible={false} style={useStyles().fill} />
  </TVFocusGuideView>
);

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
  fill: StyleSheet.absoluteFillObject,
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
