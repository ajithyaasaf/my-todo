import React, { useMemo, useState } from 'react';
import {
  Dimensions,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Svg, { G, Rect, Text as SvgText } from 'react-native-svg';
import type { ThemePalette } from '../../constants/theme';
import type { HeatmapCell } from '../../utils/analytics';
import { formatDisplayDate, formatMinutesLabel } from '../../utils/time';

interface HeatmapGridProps {
  cells: HeatmapCell[];
  palette: ThemePalette;
}

const MONTH_NAMES = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

export function HeatmapGrid({ cells, palette }: HeatmapGridProps) {
  const [selectedCell, setSelectedCell] = useState<HeatmapCell | null>(null);

  const { weekCount, monthLabels } = useMemo(() => {
    const maxWeek = cells.reduce((max, c) => Math.max(max, c.weekIndex), 0);
    let lastMonth = -1;
    const labels: Array<{ weekIndex: number; label: string }> = [];
    for (let w = 0; w <= maxWeek; w++) {
      const colCell = cells.find((c) => c.weekIndex === w && c.dayOfWeek === 0) ??
        cells.find((c) => c.weekIndex === w);
      if (!colCell) continue;
      const monthIdx = Number(colCell.dateKey.slice(5, 7)) - 1;
      if (monthIdx !== lastMonth) {
        lastMonth = monthIdx;
        const label = MONTH_NAMES[monthIdx];
        if (label) {
          labels.push({ weekIndex: w, label });
        }
      }
    }
    return { weekCount: maxWeek + 1, monthLabels: labels };
  }, [cells]);

  const cellSize = 11;
  const gap = 3;
  const step = cellSize + gap;
  const topOffset = 18;
  const svgWidth = Math.max(
    Dimensions.get('window').width - 64,
    weekCount * step + 8
  );
  const svgHeight = topOffset + 7 * step + 4;

  return (
    <View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
        <Svg width={svgWidth} height={svgHeight}>
          <G>
            {monthLabels.map((m) => (
              <SvgText
                key={`${m.weekIndex}-${m.label}`}
                x={m.weekIndex * step}
                y={11}
                fontSize={10}
                fill={palette.textMuted}
                fontWeight="600"
              >
                {m.label}
              </SvgText>
            ))}

            {cells.map((cell) => {
              const isSelected = selectedCell?.dateKey === cell.dateKey;
              return (
                <Rect
                  key={cell.dateKey}
                  x={cell.weekIndex * step}
                  y={topOffset + cell.dayOfWeek * step}
                  width={cellSize}
                  height={cellSize}
                  rx={2.5}
                  fill={palette.heatmapLevels[cell.level]}
                  stroke={isSelected ? palette.textPrimary : 'transparent'}
                  strokeWidth={isSelected ? 1.5 : 0}
                  onPress={() => setSelectedCell(cell)}
                />
              );
            })}
          </G>
        </Svg>
      </ScrollView>

      <View style={styles.footerRow}>
        {selectedCell ? (
          <Pressable
            onPress={() => setSelectedCell(null)}
            style={[
              styles.tooltipPill,
              {
                backgroundColor: palette.accentSoft,
                borderColor: palette.accent,
              },
            ]}
          >
            <Text style={{ fontSize: 12, fontWeight: '600', color: palette.accentText }}>
              {formatDisplayDate(selectedCell.dateKey)} ({selectedCell.dateKey}):{' '}
              {formatMinutesLabel(selectedCell.minutes)}
            </Text>
          </Pressable>
        ) : (
          <Text style={{ fontSize: 11, color: palette.textMuted }}>
            Tap any square to inspect study total
          </Text>
        )}

        <View style={styles.legendRow}>
          <Text style={{ fontSize: 10, color: palette.textMuted }}>Less</Text>
          {palette.heatmapLevels.map((color, idx) => (
            <View
              key={idx}
              style={[styles.legendSwatch, { backgroundColor: color }]}
            />
          ))}
          <Text style={{ fontSize: 10, color: palette.textMuted }}>More</Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 10,
    flexWrap: 'wrap',
    gap: 8,
  },
  tooltipPill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    borderWidth: 1,
  },
  legendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginLeft: 'auto',
  },
  legendSwatch: {
    width: 10,
    height: 10,
    borderRadius: 2,
  },
});
