import Svg, { Circle, Path, Rect } from 'react-native-svg';

export type IconName =
  | 'home'
  | 'chart'
  | 'dumbbell'
  | 'play'
  | 'pause'
  | 'plus'
  | 'minus'
  | 'check'
  | 'back'
  | 'chevron'
  | 'clock'
  | 'flame'
  | 'info'
  | 'skip'
  | 'x'
  | 'cube'
  | 'trophy'
  | 'edit'
  | 'trash'
  | 'up'
  | 'down'
  | 'user'
  | 'list'
  | 'download'
  | 'upload'
  | 'grip';

export function Icon({
  name,
  size = 20,
  color = '#fff',
  strokeWidth = 2,
}: {
  name: IconName;
  size?: number;
  color?: string;
  strokeWidth?: number;
}) {
  const p = { stroke: color, strokeWidth, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, fill: 'none' };
  const solid = { fill: color, stroke: 'none' };
  let body: React.ReactNode;
  switch (name) {
    case 'home':
      body = <Path {...p} d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z" />;
      break;
    case 'chart':
      body = (
        <>
          <Path {...p} d="M3 20h18" />
          <Path {...p} d="m4 15 5-5 4 3 7-7" />
          <Path {...p} d="M15 6h5v5" />
        </>
      );
      break;
    case 'dumbbell':
      body = <Path {...p} d="M6.5 6.5v11M17.5 6.5v11M3.5 9v6M20.5 9v6M6.5 12h11" />;
      break;
    case 'play':
      body = <Path {...solid} d="M8 5.6v12.8a1.3 1.3 0 0 0 2 1.1l10-6.4a1.3 1.3 0 0 0 0-2.2L10 4.5a1.3 1.3 0 0 0-2 1.1z" />;
      break;
    case 'pause':
      body = (
        <>
          <Rect {...solid} x="6" y="4.5" width="4" height="15" rx="1.2" />
          <Rect {...solid} x="14" y="4.5" width="4" height="15" rx="1.2" />
        </>
      );
      break;
    case 'plus':
      body = <Path {...p} d="M12 5v14M5 12h14" />;
      break;
    case 'minus':
      body = <Path {...p} d="M5 12h14" />;
      break;
    case 'check':
      body = <Path {...p} d="m5 12.5 4.5 4.5L19 7.5" />;
      break;
    case 'back':
      body = <Path {...p} d="M15 5 8 12l7 7" />;
      break;
    case 'chevron':
      body = <Path {...p} d="m9 5 7 7-7 7" />;
      break;
    case 'up':
      body = <Path {...p} d="m5 15 7-7 7 7" />;
      break;
    case 'down':
      body = <Path {...p} d="m5 9 7 7 7-7" />;
      break;
    case 'clock':
      body = (
        <>
          <Circle {...p} cx="12" cy="12" r="8.5" />
          <Path {...p} d="M12 7.5V12l3 2" />
        </>
      );
      break;
    case 'flame':
      body = <Path {...p} d="M12 3c1 3.5 5 5.5 5 10a5 5 0 0 1-10 0c0-2 1-3.5 2-4.5.3 1.6 1 2.5 2 2.5-1-3 0-5.5 1-8z" />;
      break;
    case 'info':
      body = (
        <>
          <Circle {...p} cx="12" cy="12" r="8.5" />
          <Path {...p} d="M12 11v5M12 8h.01" />
        </>
      );
      break;
    case 'skip':
      body = <Path {...p} d="M6 5v14l9-7zM18 5v14" />;
      break;
    case 'x':
      body = <Path {...p} d="M6 6l12 12M18 6 6 18" />;
      break;
    case 'cube':
      body = (
        <>
          <Path {...p} d="m12 3 8 4.5v9L12 21l-8-4.5v-9z" />
          <Path {...p} d="m4 7.5 8 4.5 8-4.5M12 12v9" />
        </>
      );
      break;
    case 'trophy':
      body = (
        <>
          <Path {...p} d="M8 4h8v5a4 4 0 0 1-8 0z" />
          <Path {...p} d="M8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 13v4M8.5 20h7" />
        </>
      );
      break;
    case 'edit':
      body = <Path {...p} d="M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4" />;
      break;
    case 'user':
      body = (
        <>
          <Circle {...p} cx={12} cy={8} r={4} />
          <Path {...p} d="M4 21a8 8 0 0 1 16 0" />
        </>
      );
      break;
    case 'list':
      body = <Path {...p} d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01" />;
      break;
    case 'download':
      body = <Path {...p} d="M12 4v11M7 10l5 5 5-5M5 20h14" />;
      break;
    case 'upload':
      body = <Path {...p} d="M12 15V4M7 9l5-5 5 5M5 20h14" />;
      break;
    case 'grip':
      body = (
        <>
          {[6, 12, 18].map((y) => (
            <Circle key={`a${y}`} cx={9} cy={y} r={1.6} {...solid} />
          ))}
          {[6, 12, 18].map((y) => (
            <Circle key={`b${y}`} cx={15} cy={y} r={1.6} {...solid} />
          ))}
        </>
      );
      break;
    case 'trash':
      body = <Path {...p} d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3" />;
      break;
  }
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      {body}
    </Svg>
  );
}
