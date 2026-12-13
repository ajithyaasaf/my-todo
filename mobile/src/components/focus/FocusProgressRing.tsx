import React, { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedProps,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import Svg, {
  Circle,
  Defs,
  G,
  Line,
  LinearGradient,
  Stop,
} from 'react-native-svg';
import type { ThemePalette } from '../../constants/theme';
import { formatClock } from '../../utils/time';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

interface FocusProgressRingProps {
  size?: number;
  strokeWidth?: number;
  progress: number;
  displaySeconds: number;
  subjectName: string;
  subjectColor: string;
  taskTitle: string | null;
  statusLabel: string;
  palette: ThemePalette;
  zenMode?: boolean;
}

export function FocusProgressRing({
  size = 264,
  strokeWidth = 12,
  progress,
  displaySeconds,
  subjectName,
  subjectColor,
  taskTitle,
  statusLabel,
  palette,
  zenMode = false,
}: FocusProgressRingProps) {
  const center = size / 2;
  const radius = center - strokeWidth - 16;
  const circumference = 2 * Math.PI * radius;

  const animatedProgress = useSharedValue(progress);

  useEffect(() => {
    animatedProgress.value = withTiming(Math.max(0, Math.min(1, progress)), {
      duration: 320,
      easing: Easing.out(Easing.cubic),
    });
  }, [progress, animatedProgress]);

  const animatedProps = useAnimatedProps(() => ({
    strokeDashoffset: circumference * (1 - animatedProgress.value),
  }));

  const ticks = Array.from({ length: 60 }, (_, idx) => {
    const angle = (idx * 6 * Math.PI) / 180 - Math.PI / 2;
    const isMajor = idx % 5 === 0;
    const innerR = radius + strokeWidth / 2 + 5;
    const outerR = innerR + (isMajor ? 7 : 3.5);
    return {
      key: idx,
      isMajor,
      x1: center + innerR * Math.cos(angle),
      y1: center + innerR * Math.sin(angle),
      x2: center + outerR * Math.cos(angle),
      y2: center + outerR * Math.sin(angle),
    };
  });

  return (
    <View style={[styles.wrapper, { width: size, height: size }]}>
      <Svg width={size} height={size}>
        <Defs>
          <LinearGradient id="focusRingGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <Stop offset="0%" stopColor={subjectColor} />
            <Stop offset="100%" stopColor={palette.accent} />
          </LinearGradient>
        </Defs>

        {!zenMode && (
          <G>
            {ticks.map((t) => (
              <Line
                key={t.key}
                x1={t.x1}
                y1={t.y1}
                x2={t.x2}
                y2={t.y2}
                stroke={t.isMajor ? palette.textMuted : palette.border}
                strokeWidth={t.isMajor ? 1.75 : 1}
                strokeLinecap="round"
                opacity={t.isMajor ? 0.65 : 0.45}
              />
            ))}
          </G>
        )}

        <Circle
          cx={center}
          cy={center}
          r={radius}
          stroke={palette.ringTrack}
          strokeWidth={strokeWidth}
          fill="none"
        />

        <AnimatedCircle
          cx={center}
          cy={center}
          r={radius}
          stroke="url(#focusRingGrad)"
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={`${circumference} ${circumference}`}
          animatedProps={animatedProps}
          fill="none"
          rotation={-90}
          origin={`${center}, ${center}`}
        />
      </Svg>

      <View style={styles.centerContent} pointerEvents="none">
        <View
          style={[
            styles.subjectTag,
            { backgroundColor: `${subjectColor}1A` },
          ]}
        >
          <View style={[styles.dot, { backgroundColor: subjectColor }]} />
          <Text
            numberOfLines={1}
            style={[styles.subjectText, { color: subjectColor }]}
          >
            {subjectName.toUpperCase()}
          </Text>
        </View>

        <Text
          style={[
            styles.clockText,
            {
              color: palette.textPrimary,
              fontVariant: ['tabular-nums'],
            },
          ]}
        >
          {formatClock(displaySeconds)}
        </Text>

        {taskTitle ? (
          <Text
            numberOfLines={1}
            style={[styles.taskText, { color: palette.textSecondary }]}
          >
            {taskTitle}
          </Text>
        ) : null}

        <Text style={[styles.statusText, { color: palette.textMuted }]}>
          {statusLabel}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
  },
  centerContent: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
  },
  subjectTag: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    marginBottom: 8,
    maxWidth: 165,
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 999,
    marginRight: 6,
  },
  subjectText: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.8,
  },
  clockText: {
    fontSize: 48,
    fontWeight: '700',
    letterSpacing: -1,
    lineHeight: 54,
  },
  taskText: {
    fontSize: 13,
    fontWeight: '600',
    marginTop: 4,
    maxWidth: 170,
    textAlign: 'center',
  },
  statusText: {
    fontSize: 12,
    fontWeight: '500',
    marginTop: 4,
  },
});
