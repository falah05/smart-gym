import type { BatteryLevel } from '../types/ble';
import { Icon } from './Icon';

interface BatteryBadgeProps {
  level: BatteryLevel;
}

export function BatteryBadge({ level }: BatteryBadgeProps) {
  if (level === null) {
    return (
      <span className="battery-badge battery-badge--unknown">
        <Icon name="battery" /> N/A
      </span>
    );
  }

  // REVISI: 0-20% merah, 20-50% biru, 51-100% hijau
  const iconName = level <= 20 ? 'battery' : level <= 50 ? 'battery-half' : 'battery-full';
  const className =
    level <= 20
      ? 'battery-badge battery-badge--low'
      : level <= 50
        ? 'battery-badge battery-badge--medium'
        : 'battery-badge battery-badge--high';

  return (
    <span className={className}>
      <Icon name={iconName} /> {level}%
    </span>
  );
}
