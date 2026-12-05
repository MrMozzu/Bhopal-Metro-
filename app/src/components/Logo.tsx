import Svg, { Circle, Polyline, Rect } from 'react-native-svg';

const NAVY = '#0D3B78';
const ORANGE = '#F0801E';
const BLUE = '#40A0FF';

/** App logo: the two corridors crossing at the planned Pul Bogda interchange. Same design as the app icon (tools/make_logo.py). */
export function Logo({ size = 48 }: { size?: number }) {
  const end = (x: number, y: number, c: string) => (
    <>
      <Circle cx={x} cy={y} r={6.2} fill="#fff" />
      <Circle cx={x} cy={y} r={2.8} fill={c} />
    </>
  );
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100" accessibilityLabel="Bhopal Metro logo">
      <Rect width={100} height={100} rx={22} fill={NAVY} />
      <Polyline points="16,44 64,44 84,24" stroke={BLUE} strokeWidth={10} fill="none" strokeLinejoin="round" />
      <Polyline points="38,16 38,58 62,82" stroke={ORANGE} strokeWidth={10} fill="none" strokeLinejoin="round" />
      {end(16, 44, BLUE)}
      {end(84, 24, BLUE)}
      {end(38, 16, ORANGE)}
      {end(62, 82, ORANGE)}
      <Circle cx={38} cy={44} r={10} fill="#fff" />
      <Circle cx={38} cy={44} r={5} fill={NAVY} />
    </Svg>
  );
}
