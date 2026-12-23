import logoUrl from "../../../assets/civicfix-logo.jpg";

export function LogoMark({ size = 40 }) {
  return (
    <img
      src={logoUrl}
      alt="CivicFix logo"
      width={size}
      height={size}
      style={{
        width: size,
        height: size,
        borderRadius: Math.round(size * 0.26),
        objectFit: "cover",
        display: "block",
        flexShrink: 0,
        boxShadow: "0 4px 12px rgba(59, 130, 246, 0.25)",
      }}
    />
  );
}
