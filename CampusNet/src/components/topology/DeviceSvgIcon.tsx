import { useTheme } from '../../store/themeStore';
import { DeviceType } from '../../types/network';

interface DeviceSvgIconProps {
  type: DeviceType;
  accentColor: string;
}

/**
 * Crisp schematic hardware icons rendered centered at (0, 0) inside an SVG <g> node.
 */
export function DeviceSvgIcon({ type, accentColor }: DeviceSvgIconProps) {
  const { isDark } = useTheme();
  const surfaceFill = isDark ? '#131C2E' : '#FFFFFF';
  const chassisFill = isDark ? '#1E293B' : '#F1F5F9';

  switch (type) {
    case 'router':
      return (
        <g stroke={accentColor} strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round">
          {/* Cylindrical router chassis */}
          <ellipse cx="0" cy="-7" rx="13" ry="5" fill={surfaceFill} />
          <path d="M-13 -7 V6 C-13 9 13 9 13 6 V-7" fill={chassisFill} />
          <ellipse cx="0" cy="-7" rx="13" ry="5" />
          {/* Crossed routing arrows on top */}
          <path d="M-6 -8.5 L6 -5.5 M3.5 -7.5 L6 -5.5 L3.2 -4.8" strokeWidth="1.5" />
          <path d="M6 -8.5 L-6 -5.5 M-3.5 -7.5 L-6 -5.5 L-3.2 -4.8" strokeWidth="1.5" />
          {/* Front LED / interface dots */}
          <circle cx="-6" cy="2.5" r="1.2" fill={accentColor} stroke="none" />
          <circle cx="-2" cy="2.5" r="1.2" fill={accentColor} stroke="none" />
          <rect x="2.5" y="1" width="6" height="3" rx="0.8" strokeWidth="1.2" />
        </g>
      );

    case 'switch':
      return (
        <g stroke={accentColor} strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round">
          {/* Rack-mount switch chassis */}
          <rect x="-14" y="-8" width="28" height="16" rx="2.5" fill={chassisFill} />
          {/* Port bays */}
          <rect x="-10.5" y="-3" width="3.5" height="3.5" rx="0.6" strokeWidth="1.3" fill={surfaceFill} />
          <rect x="-5.5" y="-3" width="3.5" height="3.5" rx="0.6" strokeWidth="1.3" fill={surfaceFill} />
          <rect x="-0.5" y="-3" width="3.5" height="3.5" rx="0.6" strokeWidth="1.3" fill={surfaceFill} />
          <rect x="4.5" y="-3" width="3.5" height="3.5" rx="0.6" strokeWidth="1.3" fill={surfaceFill} />
          {/* Directional switching arrows */}
          <path d="M-9 4 H4 M1.5 2 L4 4 L1.5 6" strokeWidth="1.4" />
          <circle cx="10.2" cy="-1.2" r="1.3" fill={accentColor} stroke="none" />
          <circle cx="10.2" cy="3.5" r="1.3" fill={accentColor} stroke="none" />
        </g>
      );

    case 'server':
      return (
        <g stroke={accentColor} strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round">
          {/* Dual rack-blade server tower */}
          <rect x="-11" y="-12" width="22" height="24" rx="2.5" fill={chassisFill} />
          <line x1="-11" y1="-4" x2="11" y2="-4" strokeWidth="1.5" />
          <line x1="-11" y1="4" x2="11" y2="4" strokeWidth="1.5" />
          {/* Drive bay lines + status LEDs */}
          <line x1="-7" y1="-8" x2="2" y2="-8" strokeWidth="1.6" />
          <circle cx="6.5" cy="-8" r="1.3" fill={accentColor} stroke="none" />
          <line x1="-7" y1="0" x2="2" y2="0" strokeWidth="1.6" />
          <circle cx="6.5" cy="0" r="1.3" fill={accentColor} stroke="none" />
          <line x1="-7" y1="8" x2="2" y2="8" strokeWidth="1.6" />
          <circle cx="6.5" cy="8" r="1.3" fill={accentColor} stroke="none" />
        </g>
      );

    case 'access_point':
      return (
        <g stroke={accentColor} strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round">
          {/* Transceiver base */}
          <rect x="-11" y="2" width="22" height="8" rx="2.5" fill={chassisFill} />
          <circle cx="-5.5" cy="6" r="1.2" fill={accentColor} stroke="none" />
          <circle cx="0" cy="6" r="1.2" fill={accentColor} stroke="none" />
          <circle cx="5.5" cy="6" r="1.2" fill={accentColor} stroke="none" />
          {/* Center antenna + wireless signal arcs */}
          <line x1="0" y1="2" x2="0" y2="-5.5" strokeWidth="1.9" />
          <circle cx="0" cy="-6.5" r="1.6" fill={accentColor} stroke="none" />
          <path d="M-5.5 -4.5 A7 7 0 0 1 -5.5 -10.5" strokeWidth="1.6" />
          <path d="M5.5 -4.5 A7 7 0 0 0 5.5 -10.5" strokeWidth="1.6" />
          <path d="M-9.5 -2.5 A11.5 11.5 0 0 1 -9.5 -12.5" strokeWidth="1.4" opacity="0.75" />
          <path d="M9.5 -2.5 A11.5 11.5 0 0 0 9.5 -12.5" strokeWidth="1.4" opacity="0.75" />
        </g>
      );

    case 'computer':
    default:
      return (
        <g stroke={accentColor} strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round">
          {/* Monitor screen */}
          <rect x="-12" y="-10" width="24" height="15" rx="2" fill={chassisFill} />
          <line x1="-8" y1="-5" x2="4" y2="-5" strokeWidth="1.4" opacity="0.75" />
          <line x1="-8" y1="-1" x2="8" y2="-1" strokeWidth="1.4" opacity="0.55" />
          {/* Stand */}
          <line x1="0" y1="5" x2="0" y2="9.5" />
          <line x1="-6.5" y1="9.5" x2="6.5" y2="9.5" />
        </g>
      );
  }
}
