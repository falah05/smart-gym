import { Icon } from './Icon';

interface MetricTileProps {
  label: string;
  value: string;
  unit?: string;
  iconName: string;
  accent?: 'orange' | 'cyan';
}

export function MetricTile({
  label,
  value,
  unit,
  iconName,
  accent = 'orange',
}: MetricTileProps) {
  return (
    <div className={`metric-tile metric-tile--${accent}`}>
      <div className="metric-tile__icon">
        <Icon name={iconName} />
      </div>
      <div className="metric-tile__value">
        {value}
        {unit && <span className="metric-tile__unit">{unit}</span>}
      </div>
      <div className="metric-tile__label">{label}</div>
    </div>
  );
}
