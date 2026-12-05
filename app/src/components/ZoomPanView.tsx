import { Ionicons } from '@expo/vector-icons';
import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import { GestureDetector, useExclusiveGestures, usePanGesture, usePinchGesture, useSimultaneousGestures, useTapGesture } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { colors, minTap, radius, space } from '@/theme';

const MIN = 0.35;
const MAX = 3;

/**
 * Pinch to zoom (around the fingers), drag to pan, double-tap to zoom in, tap to select.
 * `onTap` receives content coordinates (already corrected for zoom and pan).
 */
export function ZoomPanView({
  contentWidth,
  contentHeight,
  initialScale,
  focus,
  onTap,
  labels,
  children,
}: {
  contentWidth: number;
  contentHeight: number;
  initialScale: number;
  /** Content point to centre on first layout and on reset. */
  focus: { x: number; y: number };
  onTap: (x: number, y: number, scale: number) => void;
  labels: { zoomIn: string; zoomOut: string; reset: string };
  children: ReactNode;
}) {
  const s = useSharedValue(initialScale);
  const tx = useSharedValue(0);
  const ty = useSharedValue(0);
  const vw = useSharedValue(0);
  const vh = useSharedValue(0);
  const [ready, setReady] = useState(false);

  const centreOn = (scale: number, animate: boolean) => {
    const nx = vw.value / 2 - focus.x * scale;
    const ny = vh.value / 2 - focus.y * scale;
    if (animate) {
      s.value = withTiming(scale);
      tx.value = withTiming(nx);
      ty.value = withTiming(ny);
    } else {
      s.value = scale;
      tx.value = nx;
      ty.value = ny;
    }
  };

  const onLayout = (e: LayoutChangeEvent) => {
    vw.value = e.nativeEvent.layout.width;
    vh.value = e.nativeEvent.layout.height;
    if (!ready) {
      centreOn(initialScale, false);
      setReady(true);
    }
  };

  /** Keep at least part of the content on screen after a gesture. */
  const settle = () => {
    'worklet';
    const cw = contentWidth * s.value;
    const ch = contentHeight * s.value;
    const m = 80;
    const clampAxis = (t: number, c: number, v: number) => {
      'worklet';
      if (c + 2 * m <= v) return (v - c) / 2;
      return Math.min(m, Math.max(v - c - m, t));
    };
    tx.value = withTiming(clampAxis(tx.value, cw, vw.value));
    ty.value = withTiming(clampAxis(ty.value, ch, vh.value));
  };

  const zoomAround = (factor: number, fx: number, fy: number, animate: boolean) => {
    'worklet';
    const s0 = s.value;
    const s1 = Math.min(MAX, Math.max(MIN, s0 * factor));
    const nx = fx - (fx - tx.value) * (s1 / s0);
    const ny = fy - (fy - ty.value) * (s1 / s0);
    if (animate) {
      s.value = withTiming(s1);
      tx.value = withTiming(nx);
      ty.value = withTiming(ny);
    } else {
      s.value = s1;
      tx.value = nx;
      ty.value = ny;
    }
  };

  const pan = usePanGesture({
    minDistance: 4,
    onUpdate: (e) => {
      'worklet';
      tx.value += e.changeX;
      ty.value += e.changeY;
    },
    onDeactivate: () => {
      'worklet';
      settle();
    },
  });

  const pinch = usePinchGesture({
    onUpdate: (e) => {
      'worklet';
      zoomAround(e.scaleChange, e.focalX, e.focalY, false);
    },
    onDeactivate: () => {
      'worklet';
      settle();
    },
  });

  const doubleTap = useTapGesture({
    numberOfTaps: 2,
    onActivate: (e) => {
      'worklet';
      zoomAround(1.8, e.x, e.y, true);
    },
  });

  const tap = useTapGesture({
    runOnJS: true,
    onActivate: (e) => {
      onTap((e.x - tx.value) / s.value, (e.y - ty.value) / s.value, s.value);
    },
  });

  const taps = useExclusiveGestures(doubleTap, tap);
  const gesture = useSimultaneousGestures(pan, pinch, taps);

  const style = useAnimatedStyle(() => ({
    transform: [{ translateX: tx.value }, { translateY: ty.value }, { scale: s.value }],
  }));

  return (
    <View style={styles.wrap} onLayout={onLayout}>
      <GestureDetector gesture={gesture}>
        <View style={StyleSheet.absoluteFill} collapsable={false}>
          <Animated.View style={[{ width: contentWidth, height: contentHeight, transformOrigin: 'top left', opacity: ready ? 1 : 0 }, style]}>{children}</Animated.View>
        </View>
      </GestureDetector>

      <View style={styles.controls}>
        <Ctrl icon="add" label={labels.zoomIn} onPress={() => zoomAround(1.4, vw.value / 2, vh.value / 2, true)} />
        <Ctrl icon="remove" label={labels.zoomOut} onPress={() => zoomAround(1 / 1.4, vw.value / 2, vh.value / 2, true)} />
        <Ctrl icon="locate" label={labels.reset} onPress={() => centreOn(initialScale, true)} />
      </View>
    </View>
  );
}

function Ctrl({ icon, label, onPress }: { icon: keyof typeof Ionicons.glyphMap; label: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} style={({ pressed }) => [styles.btn, pressed && { backgroundColor: colors.neutralBg }]}>
      <Ionicons name={icon} size={24} color={colors.text} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, overflow: 'hidden', backgroundColor: colors.card },
  controls: { position: 'absolute', right: space.md, top: space.md, gap: space.sm },
  btn: {
    width: minTap,
    height: minTap,
    borderRadius: radius,
    backgroundColor: colors.card,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.border,
    elevation: 3,
    shadowColor: '#000',
    shadowOpacity: 0.15,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 1 },
  },
});
