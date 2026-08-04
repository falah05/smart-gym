interface IconProps {
  /** Nama icon Bootstrap Icons tanpa prefix "bi-", contoh: "fire", "arrow-repeat" */
  name: string;
  className?: string;
}

/** Wrapper kecil untuk Bootstrap Icons (bootstrap-icons), pengganti emoji di seluruh app. */
export function Icon({ name, className = '' }: IconProps) {
  return <i className={`bi bi-${name} ${className}`.trim()} aria-hidden="true" />;
}
