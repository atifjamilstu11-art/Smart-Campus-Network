import { AlertCircle, AlertTriangle, Info } from 'lucide-react';
import { FaultSeverity, NetworkDevice } from '../types/network';

export const FAULT_SEVERITY_META: Record<
  FaultSeverity,
  { label: string; textClass: string; bgClass: string; icon: typeof AlertCircle }
> = {
  critical: {
    label: 'Critical',
    textClass: 'text-[#B91C1C]',
    bgClass: 'bg-[#FEF2F2] border-[#FECACA] text-[#991B1B]',
    icon: AlertCircle,
  },
  high: {
    label: 'High',
    textClass: 'text-[#115E59]',
    bgClass: 'bg-[#F0FDFA] border-[#FDE68A] text-[#134E4A]',
    icon: AlertTriangle,
  },
  medium: {
    label: 'Medium',
    textClass: 'text-[#0F766E]',
    bgClass: 'bg-[#CCFBF1] border-[#5EEAD4] text-[#115E59]',
    icon: AlertTriangle,
  },
  low: {
    label: 'Low',
    textClass: 'text-[#1E3A5F]',
    bgClass: 'bg-[#F1F5F9] border-[#CBD5E1] text-[#0F2A4A]',
    icon: Info,
  },
};

export function computeTopologyViewBox(
  devices: NetworkDevice[],
  options: {
    emptyViewBox: string;
    padX: number;
    padY: number;
    minWidth: number;
    minHeight: number;
  }
): string {
  if (devices.length === 0) return options.emptyViewBox;

  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const d of devices) {
    if (d.x < minX) minX = d.x;
    if (d.x > maxX) maxX = d.x;
    if (d.y < minY) minY = d.y;
    if (d.y > maxY) maxY = d.y;
  }

  const width = Math.max(options.minWidth, maxX - minX + options.padX * 2);
  const height = Math.max(options.minHeight, maxY - minY + options.padY * 2);
  const cx = (minX + maxX) / 2;
  const cy = (minY + maxY) / 2;
  return `${Math.round(cx - width / 2)} ${Math.round(cy - height / 2)} ${Math.round(
    width
  )} ${Math.round(height)}`;
}
