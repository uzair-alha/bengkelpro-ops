interface BrandMarkProps {
  inverted?: boolean;
  size?: number;
}

export function BrandMark({ inverted = false, size = 36 }: BrandMarkProps) {
  const ink = inverted ? "#FFFFFF" : "#171717";

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 36 36"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className="shrink-0"
    >
      {/* Precision open-end wrench silhouette */}
      <path
        d="M27.2 8.8L22.5 13.5L18.5 12.2L17.2 8.2L21.9 3.5C17.8 2.8 13.4 4.5 11.2 8.4C9.5 11.4 9.7 15 11.4 17.8L4.8 24.4C3.5 25.7 3.5 27.8 4.8 29.1L6.9 31.2C8.2 32.5 10.3 32.5 11.6 31.2L18.2 24.6C21 26.3 24.6 26.5 27.6 24.8C31.5 22.6 33.2 18.2 32.5 14.1L27.2 8.8Z"
        stroke={ink}
        strokeWidth="2.5"
        strokeLinejoin="miter"
      />
      {/* Signature brake-red jaw accent */}
      <polygon points="25.5,7.5 30.5,12.5 27.5,15.5 22.5,10.5" fill="#C8321A" />
      <circle cx="9" cy="27" r="1.8" fill={ink} />
    </svg>
  );
}
