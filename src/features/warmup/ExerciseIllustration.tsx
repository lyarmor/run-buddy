import type { WarmupMode } from './exercises';

interface IllustrationProps {
  exerciseId: string;
  mode: WarmupMode;
}

export function ExerciseIllustration({ exerciseId, mode }: IllustrationProps) {
  const accent = mode === 'warmup' ? '#2563EB' : '#0EA5E9';
  const accentSoft = mode === 'warmup' ? '#DBEAFE' : '#E0F2FE';
  const figure = '#1E293B';

  const renderPose = () => {
    switch (exerciseId) {
      case 'ankle-rolls':
        return (
          <>
            <circle cx="80" cy="34" r="10" fill={figure} />
            <path d="M80 46 L78 86 L68 124 M78 86 L92 114 L106 122" stroke={figure} strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M78 56 L62 76 M78 56 L94 74" stroke={figure} strokeWidth="5.5" strokeLinecap="round" />
            <circle cx="108" cy="124" r="10" fill={accentSoft} stroke={accent} strokeWidth="2.5" />
            <path d="M96 124 A12 12 0 1 1 118 130" stroke={accent} strokeWidth="3" strokeLinecap="round" fill="none" />
            <polygon points="118,133 113,126 122,126" fill={accent} />
          </>
        );
      case 'high-knees':
        return (
          <>
            <circle cx="80" cy="30" r="10" fill={figure} />
            <path d="M80 42 L80 82 L70 124" stroke={figure} strokeWidth="6" strokeLinecap="round" />
            <path d="M80 82 L106 72 L108 102" stroke={accent} strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M80 54 L62 68 L68 50 M80 54 L98 64 L106 46" stroke={figure} strokeWidth="5.5" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M118 86 L118 66" stroke={accent} strokeWidth="3" strokeLinecap="round" />
            <polygon points="118,60 113,68 123,68" fill={accent} />
          </>
        );
      case 'leg-swings':
        return (
          <>
            <line x1="42" y1="32" x2="42" y2="128" stroke="#CBD5E1" strokeWidth="5" strokeLinecap="round" />
            <circle cx="76" cy="34" r="10" fill={figure} />
            <path d="M76 46 L76 84 L74 126" stroke={figure} strokeWidth="6" strokeLinecap="round" />
            <path d="M76 56 L44 62" stroke={figure} strokeWidth="5.5" strokeLinecap="round" />
            <path d="M76 84 L112 96" stroke={accent} strokeWidth="6" strokeLinecap="round" />
            <path d="M76 84 L54 114" stroke="#94A3B8" strokeWidth="4" strokeDasharray="4 4" strokeLinecap="round" />
            <path d="M62 118 Q88 130 114 106" stroke={accent} strokeWidth="2.8" strokeLinecap="round" fill="none" />
          </>
        );
      case 'lunge-twist':
        return (
          <>
            <circle cx="78" cy="38" r="10" fill={figure} />
            <path d="M78 50 L78 86" stroke={figure} strokeWidth="6" strokeLinecap="round" />
            <path d="M78 86 L104 88 L104 124" stroke={accent} strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M78 86 L54 106 L44 124" stroke={figure} strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M58 62 L98 62" stroke={accent} strokeWidth="5.5" strokeLinecap="round" />
            <path d="M62 46 Q78 38 96 46" stroke={accent} strokeWidth="2.8" strokeLinecap="round" fill="none" />
            <polygon points="99,48 91,49 95,41" fill={accent} />
          </>
        );
      case 'butt-kicks':
        return (
          <>
            <circle cx="84" cy="32" r="10" fill={figure} />
            <path d="M84 44 L80 84 L82 126" stroke={figure} strokeWidth="6" strokeLinecap="round" />
            <path d="M80 84 L74 108 L54 90" stroke={accent} strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M82 54 L66 70 M82 54 L100 66" stroke={figure} strokeWidth="5.5" strokeLinecap="round" />
            <path d="M54 108 Q46 96 52 82" stroke={accent} strokeWidth="2.8" strokeLinecap="round" fill="none" />
          </>
        );
      case 'jumping-jacks':
        return (
          <>
            <circle cx="80" cy="32" r="10" fill={figure} />
            <path d="M80 44 L80 84" stroke={figure} strokeWidth="6" strokeLinecap="round" />
            <path d="M80 54 L52 30 M80 54 L108 30" stroke={accent} strokeWidth="5.5" strokeLinecap="round" />
            <path d="M80 84 L58 124 M80 84 L102 124" stroke={figure} strokeWidth="6" strokeLinecap="round" />
            <path d="M46 42 L38 34 M114 42 L122 34" stroke={accent} strokeWidth="2.5" strokeLinecap="round" />
          </>
        );
      case 'quad-stretch':
        return (
          <>
            <circle cx="80" cy="30" r="10" fill={figure} />
            <path d="M80 42 L80 84 L80 126" stroke={figure} strokeWidth="6" strokeLinecap="round" />
            <path d="M80 84 L92 108 L104 82" stroke={accent} strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M80 54 L102 78 L104 82" stroke={figure} strokeWidth="5" strokeLinecap="round" />
            <path d="M80 54 L62 66" stroke={figure} strokeWidth="5" strokeLinecap="round" />
          </>
        );
      case 'hamstring-stretch':
        return (
          <>
            <circle cx="96" cy="54" r="10" fill={figure} />
            <path d="M90 62 L68 84 L64 126" stroke={figure} strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M68 84 L108 122" stroke={accent} strokeWidth="6" strokeLinecap="round" />
            <path d="M84 68 L98 102" stroke={figure} strokeWidth="5" strokeLinecap="round" />
            <path d="M108 122 L114 114" stroke={accent} strokeWidth="4.5" strokeLinecap="round" />
          </>
        );
      case 'calf-stretch':
        return (
          <>
            <line x1="118" y1="28" x2="118" y2="128" stroke="#CBD5E1" strokeWidth="5" strokeLinecap="round" />
            <circle cx="86" cy="38" r="10" fill={figure} />
            <path d="M84 50 L74 84 L50 124" stroke={accent} strokeWidth="6" strokeLinecap="round" />
            <path d="M74 84 L98 100 L96 124" stroke={figure} strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M82 58 L115 62" stroke={figure} strokeWidth="5.5" strokeLinecap="round" />
            <circle cx="58" cy="112" r="9" fill={accentSoft} stroke={accent} strokeWidth="2" />
          </>
        );
      case 'glute-stretch':
        return (
          <>
            <circle cx="82" cy="36" r="10" fill={figure} />
            <path d="M82 48 L72 86 L78 126" stroke={figure} strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M72 86 L98 92 L76 102" stroke={accent} strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M80 60 L96 82" stroke={figure} strokeWidth="5" strokeLinecap="round" />
          </>
        );
      case 'side-core-relax':
      default:
        return (
          <>
            <circle cx="72" cy="34" r="10" fill={figure} />
            <path d="M74 44 Q82 64 80 86" stroke={figure} strokeWidth="6" strokeLinecap="round" fill="none" />
            <path d="M80 86 L68 126 M80 86 L92 126" stroke={figure} strokeWidth="6" strokeLinecap="round" />
            <path d="M76 52 Q92 22 60 22" stroke={accent} strokeWidth="5.5" strokeLinecap="round" fill="none" />
            <path d="M74 56 L60 82" stroke={figure} strokeWidth="5" strokeLinecap="round" />
            <path d="M54 32 Q46 46 54 62" stroke={accent} strokeWidth="2.5" strokeDasharray="3 3" strokeLinecap="round" fill="none" />
          </>
        );
    }
  };

  return (
    <div
      className="mx-auto flex h-44 w-44 items-center justify-center rounded-3xl border border-slate-100 shadow-inner dark:border-slate-700/60"
      style={{ backgroundColor: accentSoft }}
    >
      <svg viewBox="0 0 160 148" className="h-40 w-40 animate-rb-float" aria-hidden="true">
        <line
          x1="28"
          y1="128"
          x2="132"
          y2="128"
          stroke="#94A3B8"
          strokeOpacity="0.45"
          strokeWidth="3"
          strokeLinecap="round"
        />
        {renderPose()}
      </svg>
    </div>
  );
}
