/**
 * Faceted 5-point "manga" star (JoJo Joestar-style) with volume:
 * each point is split into a light and dark facet meeting at a ridge,
 * giving an origami / 3D look. Purple to match the brand accent.
 */
export default function StarJojo({ size = 40, className = '' }: { size?: number; className?: string }) {
  const light = '#c56fca';
  const dark = '#712a76';
  const facets: [string, string][] = [
    ['50,50 50,2 61.17,34.63', light],
    ['50,50 61.17,34.63 95.65,35.17', dark],
    ['50,50 95.65,35.17 68.07,55.87', light],
    ['50,50 68.07,55.87 78.2,88.8', dark],
    ['50,50 78.2,88.8 50,69', light],
    ['50,50 50,69 21.8,88.8', dark],
    ['50,50 21.8,88.8 31.93,55.87', light],
    ['50,50 31.93,55.87 4.35,35.17', dark],
    ['50,50 4.35,35.17 38.83,34.63', light],
    ['50,50 38.83,34.63 50,2', dark],
  ];
  const outline = '50,2 61.17,34.63 95.65,35.17 68.07,55.87 78.2,88.8 50,69 21.8,88.8 31.93,55.87 4.35,35.17 38.83,34.63';

  return (
    <svg width={size} height={size} viewBox="0 0 100 100" className={className} aria-hidden="true">
      <defs>
        <radialGradient id="jojoStarGlow" cx="42%" cy="34%" r="75%">
          <stop offset="0%" stopColor="#e9b6ee" />
          <stop offset="45%" stopColor="#a13ca8" stopOpacity="0" />
        </radialGradient>
      </defs>
      {facets.map(([pts, fill], i) => (
        <polygon key={i} points={pts} fill={fill} />
      ))}
      {/* soft highlight for volume */}
      <polygon points={outline} fill="url(#jojoStarGlow)" />
      {/* crisp edge */}
      <polygon points={outline} fill="none" stroke="#efd4ff" strokeWidth="1.5" strokeLinejoin="round" strokeOpacity="0.9" />
    </svg>
  );
}
