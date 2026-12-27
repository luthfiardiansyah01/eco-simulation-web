/** Original drawings for the three roles: decoration beside their written names. */

export type CharacterRole = 'student' | 'teacher' | 'resident'

const SKIN = '#f1c29b'
const HAIR = '#3b2a1e'

/** Head and face, shared so the three look like one family. */
function Face() {
  return (
    <>
      <circle cx="32" cy="27" r="13" fill={SKIN} />
      <circle cx="27.5" cy="27" r="1.7" fill={HAIR} />
      <circle cx="36.5" cy="27" r="1.7" fill={HAIR} />
      <circle cx="24.5" cy="31" r="2.2" fill="#ef8f86" opacity="0.6" />
      <circle cx="39.5" cy="31" r="2.2" fill="#ef8f86" opacity="0.6" />
      <path d="M28 32.5 Q32 36 36 32.5" fill="none" stroke={HAIR} strokeWidth="1.6" strokeLinecap="round" />
    </>
  )
}

const DRAWINGS: Record<CharacterRole, { backdrop: string; art: React.ReactNode }> = {
  student: {
    backdrop: '#38bdf8',
    art: (
      <>
        <rect x="14" y="40" width="36" height="24" rx="10" fill="#e0533d" />
        <path d="M19 64 V50 Q19 40 32 40 Q45 40 45 50 V64Z" fill="#f8fafc" />
        <path d="M23 41 L26 64 H21 L19 46Z M41 41 L38 64 H43 L45 46Z" fill="#b93a28" />
        <path d="M29 41 H35 L33.5 52 L32 55 L30.5 52Z" fill="#1d4ed8" />
        <Face />
        <path d="M19 25 Q19 12 32 12 Q45 12 45 25 Q38 18 28 19 Q23 20 19 25Z" fill={HAIR} />
      </>
    ),
  },
  teacher: {
    backdrop: '#f59e0b',
    art: (
      <>
        <path d="M15 64 V52 Q15 40 32 40 Q49 40 49 52 V64Z" fill="#0f766e" />
        <path d="M26 41 L32 49 L38 41 Q35 40 32 40 Q29 40 26 41Z" fill="#f8fafc" />
        <Face />
        {/* Hair in a bun, and glasses. */}
        <circle cx="32" cy="11" r="6" fill={HAIR} />
        <path d="M19 27 Q18 13 32 13 Q46 13 45 27 Q41 19 32 19 Q23 19 19 27Z" fill={HAIR} />
        <g fill="none" stroke={HAIR} strokeWidth="1.4">
          <circle cx="27.5" cy="27" r="4" />
          <circle cx="36.5" cy="27" r="4" />
          <path d="M31.5 27 H32.5" />
        </g>
        <rect x="36" y="47" width="17" height="15" rx="2" fill="#7c3aed" />
        <path d="M39 51 H50 M39 55 H47" stroke="#f8fafc" strokeWidth="1.5" strokeLinecap="round" />
      </>
    ),
  },
  resident: {
    backdrop: '#4ade80',
    art: (
      <>
        <path d="M15 64 V52 Q15 40 32 40 Q49 40 49 52 V64Z" fill="#8b5e34" />
        <path d="M27 41 Q32 46 37 41 L36 64 H28Z" fill="#fde68a" />
        <Face />
        {/* Caping, the farmer's conical hat. */}
        <path d="M32 6 L54 23 Q32 16 10 23Z" fill="#d9a441" />
        <path d="M32 6 L43 19 Q32 17 21 19Z" fill="#e8bc62" />
      </>
    ),
  },
}

export default function RoleCharacter({ role, className = '' }: { role: CharacterRole; className?: string }) {
  const { backdrop, art } = DRAWINGS[role]

  return (
    <svg aria-hidden="true" viewBox="0 0 64 64" data-character={role} className={`rounded-full ${className}`}>
      <rect width="64" height="64" fill={backdrop} opacity="0.35" />
      {art}
    </svg>
  )
}
