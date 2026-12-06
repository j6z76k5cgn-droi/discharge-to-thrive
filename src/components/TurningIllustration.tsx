import type { PositionGuide } from '@/lib/care-engine';
import { useLang } from '@/lib/lang-store';
export function TurningIllustration({ position }: { position: PositionGuide }) {
  const en=useLang()==='en'; const side=position.id==='RIGHT'||position.id==='LEFT'; const semi=position.id==='SEMI';
  return <figure className="my-3 max-w-sm"><svg role="img" aria-label={en?'Approved positioning diagram':'رسم الوضعية المعتمدة'} viewBox="0 0 320 160" className="w-full rounded-lg bg-secondary" >
    <path d="M25 125 H295 M35 125 V145 M285 125 V145" className="stroke-ink" fill="none" strokeWidth="4" />
    <path d={semi?'M35 115 L115 60 L175 115 H285':'M35 115 H285'} className="stroke-primary" fill="none" strokeWidth="8" strokeLinecap="round" />
    <rect x={semi?80:45} y={semi?57:82} width="44" height="22" rx="6" className="fill-card stroke-primary" strokeWidth="2" />
    <circle cx={semi?106:79} cy={semi?57:78} r="14" className="fill-card stroke-ink" strokeWidth="2" />
    <path d={semi?'M118 70 L163 102 L215 94 L257 101':side?'M100 85 Q145 59 188 87 L254 92':'M100 90 L185 90 L254 92'} className="stroke-ink" fill="none" strokeWidth="12" strokeLinecap="round" />
    {side&&<><path d="M120 103 L153 77 L176 103 Z" className="fill-accent stroke-primary" strokeWidth="2" /><rect x="197" y="90" width="35" height="16" rx="5" className="fill-card stroke-primary" strokeWidth="2" /></>}
    {position.angle!==undefined&&<text x="250" y="45" className="fill-primary" fontSize="20">{position.angle}°</text>}
  </svg><figcaption className="mt-1 text-xs text-muted-foreground">{en?'Illustrative only — follow the nurse-approved position and angle.':'رسم توضيحي؛ اتبع الوضعية والزاوية المعتمدتين من الممرض.'}</figcaption></figure>;
}
