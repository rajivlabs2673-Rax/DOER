import { memo } from 'react';
import { StyleSheet, View } from 'react-native';

// 5×7 dot glyphs, in the style of the DOER logo. '#' = lit dot.
const GLYPHS: Record<string, string[]> = {
  '0': [' ### ', '#   #', '#   #', '#   #', '#   #', '#   #', ' ### '],
  '1': ['  #  ', ' ##  ', '  #  ', '  #  ', '  #  ', '  #  ', ' ### '],
  '2': [' ### ', '#   #', '    #', '   # ', '  #  ', ' #   ', '#####'],
  '3': ['#####', '   # ', '  #  ', '   # ', '    #', '#   #', ' ### '],
  '4': ['   # ', '  ## ', ' # # ', '#  # ', '#####', '   # ', '   # '],
  '5': ['#####', '#    ', '#### ', '    #', '    #', '#   #', ' ### '],
  '6': ['  ## ', ' #   ', '#    ', '#### ', '#   #', '#   #', ' ### '],
  '7': ['#####', '    #', '   # ', '  #  ', ' #   ', ' #   ', ' #   '],
  '8': [' ### ', '#   #', '#   #', ' ### ', '#   #', '#   #', ' ### '],
  '9': [' ### ', '#   #', '#   #', ' ####', '    #', '   # ', ' ##  '],
  ':': [' ', ' ', '#', ' ', '#', ' ', ' '],
  D: ['#### ', '#   #', '#   #', '#   #', '#   #', '#   #', '#### '],
  O: [' ### ', '#   #', '#   #', '#   #', '#   #', '#   #', ' ### '],
  E: ['#####', '#    ', '#    ', '#### ', '#    ', '#    ', '#####'],
  R: ['#### ', '#   #', '#   #', '#### ', '# #  ', '#  # ', '#   #'],
  ' ': ['  ', '  ', '  ', '  ', '  ', '  ', '  '],
};

type Props = {
  text: string;
  /** Diameter of one dot. */
  dot: number;
  /** Color of lit dots. */
  color: string;
  /** Color of unlit dots (LED-board look). Omit to hide them. */
  offColor?: string;
};

/** Renders text as a grid of round dots, like an LED board. */
export function DotMatrix({ text, dot, color, offColor }: Props) {
  const gap = Math.max(1, Math.round(dot * 0.14));
  return (
    <View style={styles.row} accessible accessibilityLabel={text}>
      {[...text].map((ch, i) => (
        <Glyph
          key={i}
          char={ch}
          dot={dot}
          gap={gap}
          color={color}
          offColor={offColor}
          last={i === text.length - 1}
        />
      ))}
    </View>
  );
}

/** Pixel width of `text` at a given dot size — use it to fit text to a width. */
export function dotMatrixWidth(text: string, dot: number) {
  const gap = Math.max(1, Math.round(dot * 0.14));
  const pitch = dot + gap;
  return [...text].reduce((w, ch, i) => {
    const cols = (GLYPHS[ch] ?? GLYPHS[' '])[0].length;
    return w + cols * pitch + (i === text.length - 1 ? 0 : pitch);
  }, 0);
}

const Glyph = memo(function Glyph({
  char,
  dot,
  gap,
  color,
  offColor,
  last,
}: {
  char: string;
  dot: number;
  gap: number;
  color: string;
  offColor?: string;
  last: boolean;
}) {
  const rows = GLYPHS[char] ?? GLYPHS[' '];
  return (
    <View style={{ gap, marginRight: last ? 0 : dot + gap }}>
      {rows.map((row, r) => (
        <View key={r} style={[styles.row, { gap }]}>
          {[...row].map((cell, c) => (
            <View
              key={c}
              style={{
                width: dot,
                height: dot,
                borderRadius: dot / 2,
                backgroundColor: cell === '#' ? color : (offColor ?? 'transparent'),
              }}
            />
          ))}
        </View>
      ))}
    </View>
  );
});

const styles = StyleSheet.create({
  row: { flexDirection: 'row' },
});
