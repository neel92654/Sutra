/**
 * Sutra Brand Mark — Woven Ribbon
 *
 * Two mirrored architectural capsule ribbons (Primary Navy #123B52 + Primary Teal #0F5B66)
 * aligning symmetrically across a clean horizontal breathing channel.
 * - Unboxed, flat vector geometry (no gradients, no sparkles, no dots).
 * - Crisp and unmistakable at 16px, 24px, 32px, and 64px in colour or monochrome.
 */
export function SutraMark({
  size = 28,
  variant = 'color',
}: {
  size?: number;
  variant?: 'color' | 'mono-dark' | 'mono-light' | 'inverted';
}) {
  const upperStroke =
    variant === 'mono-dark'
      ? '#172B3A'
      : variant === 'mono-light' || variant === 'inverted'
      ? '#FFFFFF'
      : '#123B52';

  const lowerStroke =
    variant === 'mono-dark'
      ? '#172B3A'
      : variant === 'mono-light'
      ? '#FFFFFF'
      : variant === 'inverted'
      ? '#7FD4CF'
      : '#0F5B66';

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 64 64"
      width={size}
      height={size}
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <path
        d="M52 14H24C16.268 14 10 20.268 10 28C10 31.866 11.567 35.366 14.1 37.9"
        stroke={upperStroke}
        strokeWidth="8.5"
        strokeLinecap="round"
      />
      <path d="M19 30L37 30" stroke={upperStroke} strokeWidth="8.5" strokeLinecap="round" />
      <path
        d="M12 50H40C47.732 50 54 43.732 54 36C54 32.134 52.433 28.634 49.9 26.1"
        stroke={lowerStroke}
        strokeWidth="8.5"
        strokeLinecap="round"
      />
      <path d="M27 34L45 34" stroke={lowerStroke} strokeWidth="8.5" strokeLinecap="round" />
    </svg>
  );
}

export function SutraLogo({
  compact = false,
  tone = 'light',
  size = 26,
}: {
  compact?: boolean;
  tone?: 'light' | 'dark';
  size?: number;
}) {
  const isDark = tone === 'dark';
  return (
    <span className="inline-flex items-center gap-2.5">
      <SutraMark size={size} variant={isDark ? 'inverted' : 'color'} />
      {!compact && (
        <span className="flex flex-col text-left leading-[1.15]">
          <span
            className={`text-[15px] font-semibold tracking-[-0.02em] ${
              isDark ? 'text-white' : 'text-[#123B52]'
            }`}
          >
            Sutra
          </span>
          <span
            className={`mt-0.5 text-[11px] font-medium ${
              isDark ? 'text-slate-200' : 'text-[#475569]'
            }`}
          >
            Financial Intelligence
          </span>
        </span>
      )}
    </span>
  );
}
