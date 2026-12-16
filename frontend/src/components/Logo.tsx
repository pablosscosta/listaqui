type LogoProps = {
  className?: string;
};

/** Map pin ("aqui") with a check mark: works in one color and at 16 px. */
export default function Logo({ className }: LogoProps) {
  return (
    <svg className={className} viewBox="0 0 32 32" aria-hidden="true" focusable="false">
      <path
        fill="var(--color-tomato)"
        d="M16 1.5C9.6 1.5 4.5 6.5 4.5 12.8 4.5 21 16 30.5 16 30.5S27.5 21 27.5 12.8C27.5 6.5 22.4 1.5 16 1.5Z"
      />
      <path
        fill="none"
        stroke="var(--color-surface)"
        strokeWidth="3.2"
        strokeLinecap="round"
        strokeLinejoin="round"
        d="m10.5 13 3.8 3.8 7.2-7.3"
      />
    </svg>
  );
}
