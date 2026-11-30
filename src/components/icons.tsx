import Svg, { Circle, Path, Rect } from 'react-native-svg';

export type IconName =
  | 'home'
  | 'calendar'
  | 'support'
  | 'user'
  | 'plane'
  | 'planeLand'
  | 'planeUp'
  | 'pin'
  | 'arrow'
  | 'back'
  | 'people'
  | 'bag'
  | 'chevron'
  | 'shield'
  | 'clock'
  | 'card'
  | 'globe'
  | 'car'
  | 'settings'
  | 'check';

/** Simple line icons (24×24). Mirrored automatically for RTL where it matters. */
export function Icon({ name, size = 22, color = '#000', strokeWidth = 1.8 }: { name: IconName; size?: number; color?: string; strokeWidth?: number }) {
  const p = { stroke: color, strokeWidth, fill: 'none', strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      {name === 'home' && <Path {...p} d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" />}
      {name === 'calendar' && (
        <>
          <Rect {...p} x={3} y={5} width={18} height={16} rx={2} />
          <Path {...p} d="M8 3v4M16 3v4M3 10h18M8 14h2M14 14h2M8 17h2" />
        </>
      )}
      {name === 'support' && (
        <>
          <Path {...p} d="M4 14v-2a8 8 0 0 1 16 0v2" />
          <Rect {...p} x={3} y={13} width={4} height={6} rx={1.5} />
          <Rect {...p} x={17} y={13} width={4} height={6} rx={1.5} />
          <Path {...p} d="M19 19c0 1.5-2 2.5-5 2.5" />
        </>
      )}
      {name === 'user' && (
        <>
          <Circle {...p} cx={12} cy={8} r={4} />
          <Path {...p} d="M4 21c0-4 3.6-6.5 8-6.5s8 2.5 8 6.5" />
        </>
      )}
      {name === 'plane' && <Path {...p} d="M10.5 13.5 3 11l1.5-1.5 8 .5 4-4.5a2 2 0 0 1 3 3L15 13l.5 8L14 22.5l-2.5-7.5L8 18v2.5L6.5 22 5 18.5 1.5 17 3 15.5h2.5z" />}
      {name === 'planeLand' && (
        <>
          <Path {...p} d="M2 21h20" />
          <Path {...p} d="M3.5 9.5 5 7l2 .8 1 3.2 4 1.4-2.2-7.6L12 4l4.6 8.2 4 1.4a1.6 1.6 0 0 1-1 3L3.8 11.4z" />
        </>
      )}
      {name === 'planeUp' && (
        <>
          <Path {...p} d="M2 21h20" />
          <Path {...p} d="M4 15.5 2.5 12.8 4.4 12l2.4 2 4.2-1.6L5.4 6.6 7.6 5.8l7.8 4.9 3.9-1.5a1.6 1.6 0 0 1 1.2 3L5.3 17.4z" />
        </>
      )}
      {name === 'pin' && (
        <>
          <Path {...p} d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z" />
          <Circle {...p} cx={12} cy={9.5} r={2.5} />
        </>
      )}
      {name === 'arrow' && <Path {...p} d="M4 12h16M14 6l6 6-6 6" />}
      {name === 'back' && <Path {...p} d="M20 12H4M10 6l-6 6 6 6" />}
      {name === 'chevron' && <Path {...p} d="M6 9l6 6 6-6" />}
      {name === 'people' && (
        <>
          <Circle {...p} cx={9} cy={8} r={3.5} />
          <Path {...p} d="M2.5 20c0-3.5 2.9-5.5 6.5-5.5s6.5 2 6.5 5.5" />
          <Path {...p} d="M16 4.8a3.5 3.5 0 0 1 0 6.4M18 14.8c2.1.7 3.5 2.4 3.5 5.2" />
        </>
      )}
      {name === 'bag' && (
        <>
          <Rect {...p} x={5} y={7} width={14} height={13} rx={2} />
          <Path {...p} d="M9 7V4.5h6V7M9 20v1.5M15 20v1.5" />
        </>
      )}
      {name === 'shield' && (
        <>
          <Path {...p} d="M12 3 4.5 6v5.5c0 4.6 3.2 8.4 7.5 9.5 4.3-1.1 7.5-4.9 7.5-9.5V6z" />
          <Path {...p} d="m8.5 12 2.5 2.5 4.5-5" />
        </>
      )}
      {name === 'clock' && (
        <>
          <Circle {...p} cx={12} cy={12} r={9} />
          <Path {...p} d="M12 7v5l3 2" />
        </>
      )}
      {name === 'card' && (
        <>
          <Rect {...p} x={2.5} y={5} width={19} height={14} rx={2} />
          <Path {...p} d="M2.5 10h19M6 15h4" />
        </>
      )}
      {name === 'globe' && (
        <>
          <Circle {...p} cx={12} cy={12} r={9} />
          <Path {...p} d="M3 12h18M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.6-3.8-9S9.5 5.6 12 3z" />
        </>
      )}
      {name === 'car' && (
        <>
          <Path {...p} d="M3 16v-3.5l2-5A2 2 0 0 1 6.9 6h10.2a2 2 0 0 1 1.9 1.5l2 5V16a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z" />
          <Path {...p} d="M3.5 12.5h17M6 17v2M18 17v2" />
          <Circle {...p} cx={7} cy={14.5} r={0.6} />
          <Circle {...p} cx={17} cy={14.5} r={0.6} />
        </>
      )}
      {name === 'settings' && (
        <>
          <Circle {...p} cx={12} cy={12} r={3} />
          <Path {...p} d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" />
        </>
      )}
      {name === 'check' && <Path {...p} d="m5 12.5 4.5 4.5L19 7.5" />}
    </Svg>
  );
}
