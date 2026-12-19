import { useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { Animated, PanResponder, Platform, View } from 'react-native';

import { Icon } from './Icon';
import { white } from './theme';

/**
 * Vertical list you reorder by dragging the grip (⋮⋮) on the right of each row.
 * Rows are assumed to have the same height (measured from the first one).
 */
export function DragList<T>({
  items,
  keyOf,
  renderItem,
  onMove,
  gap = 10,
}: {
  items: T[];
  keyOf: (item: T) => string;
  renderItem: (item: T, index: number, grip: ReactNode) => ReactNode;
  onMove: (from: number, to: number) => void;
  gap?: number;
}) {
  const [rowH, setRowH] = useState(64);
  const [drag, setDrag] = useState<{ from: number; to: number } | null>(null);
  const dy = useRef(new Animated.Value(0)).current;
  const step = rowH + gap;

  const responders = useRef(new Map<number, ReturnType<typeof PanResponder.create>>());
  const latest = useRef({ items, step, onMove });
  latest.current = { items, step, onMove };

  const responderFor = (index: number) => {
    let r = responders.current.get(index);
    if (r) return r;
    const target = (dyNow: number) => {
      const { items: list, step: s } = latest.current;
      return Math.max(0, Math.min(list.length - 1, index + Math.round(dyNow / s)));
    };
    r = PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onShouldBlockNativeResponder: () => true,
      onPanResponderGrant: () => {
        dy.setValue(0);
        setDrag({ from: index, to: index });
      },
      onPanResponderMove: (_, g) => {
        dy.setValue(g.dy);
        const to = target(g.dy);
        setDrag((d) => (d && d.to !== to ? { ...d, to } : d));
      },
      onPanResponderRelease: (_, g) => {
        const to = target(g.dy);
        setDrag(null);
        dy.setValue(0);
        if (to !== index) latest.current.onMove(index, to);
      },
      onPanResponderTerminate: () => {
        setDrag(null);
        dy.setValue(0);
      },
    });
    responders.current.set(index, r);
    return r;
  };

  return (
    <View style={{ gap }}>
      {items.map((item, i) => {
        const dragging = drag?.from === i;
        // rows between the start and the target slide over by one place
        let shift = 0;
        if (drag && !dragging) {
          if (drag.from < i && i <= drag.to) shift = -step;
          if (drag.to <= i && i < drag.from) shift = step;
        }
        const grip = (
          <View
            {...responderFor(i).panHandlers}
            accessibilityLabel="Trascina per spostare"
            style={[
              { width: 36, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 12, backgroundColor: white(0.05) },
              Platform.OS === 'web' ? ({ touchAction: 'none', cursor: 'grab' } as object) : null,
            ]}>
            <Icon name="grip" size={18} color={white(dragging ? 1 : 0.6)} />
          </View>
        );
        return (
          <Animated.View
            key={keyOf(item)}
            onLayout={i === 0 ? (e) => setRowH(e.nativeEvent.layout.height) : undefined}
            style={{
              zIndex: dragging ? 10 : 0,
              transform: [{ translateY: dragging ? dy : shift }, { scale: dragging ? 1.03 : 1 }],
              opacity: dragging ? 0.95 : 1,
            }}>
            {renderItem(item, i, grip)}
          </Animated.View>
        );
      })}
    </View>
  );
}
