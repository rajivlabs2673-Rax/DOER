// 5×7 dot glyphs, the same ones the DOER app and extension use. '#' = lit dot.
const GLYPHS = {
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
  ' ': ['  ', '  ', '  ', '  ', '  ', '  ', '  '],
};

/**
 * Text drawn as round dots, like an LED board. Scales to the width it's given.
 * `on` colours lit dots, `off` the unlit ones.
 */
export function DotMatrix({ text, on = '#fff', off = '#262626', className, label }) {
  const pitch = 10;
  const r = 4.3;
  let x = 0;
  const dots = [];
  [...text].forEach((ch, i) => {
    const rows = GLYPHS[ch] ?? GLYPHS[' '];
    rows.forEach((row, ry) =>
      [...row].forEach((cell, cx) =>
        dots.push(<circle key={`${i}-${ry}-${cx}`} cx={x + cx * pitch + pitch / 2} cy={ry * pitch + pitch / 2} r={r}
          fill={cell === '#' ? on : off} style={{ transition: 'fill .35s ease' }} />),
      ),
    );
    x += rows[0].length * pitch + (i === text.length - 1 ? 0 : pitch);
  });
  return (
    <svg className={'dots ' + (className ?? '')} viewBox={`0 0 ${x} ${7 * pitch}`} role="img" aria-label={label ?? text}>
      {dots}
    </svg>
  );
}
