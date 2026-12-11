import { useId } from 'react'

const PATHS = {
  menu: 'M4 6h16M4 12h16M4 18h16',
  sliders: 'M4 7h10M18 7h2M4 17h4M12 17h8M14 4v6M8 14v6',
  plus: 'M12 5v14M5 12h14',
  trash: 'M5 7h14M10 11v6M14 11v6M7 7l1 12h8l1-12M9 7V4h6v3',
  copy: 'M9 9h10v10H9zM5 15V5h10',
  refresh: 'M20 11a8 8 0 1 0-2.3 5.7M20 5v6h-6',
  image: 'M4 5h16v14H4zM4 15l4-4 4 4 3-3 5 5M15 9.5a1.5 1.5 0 1 0 0-.01',
  arrowUp: 'M12 19V6M6 12l6-6 6 6',
  stop: 'M7 7h10v10H7z',
  code: 'M8 8l-4 4 4 4M16 8l4 4-4 4M13.5 5l-3 14',
  sun: 'M12 4V2M12 22v-2M4 12H2M22 12h-2M5.6 5.6 4.2 4.2M19.8 19.8l-1.4-1.4M5.6 18.4l-1.4 1.4M19.8 4.2l-1.4 1.4M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z',
  moon: 'M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z',
  key: 'M14 10a4 4 0 1 0-3.5 4L9 16H7v2H5v2H3v-3l7-7M16 8h.01',
  close: 'M6 6l12 12M18 6 6 18',
  edit: 'M4 20h4L19 9l-4-4L4 16v4zM14 6l4 4',
  download: 'M12 4v11M7 10l5 5 5-5M5 20h14',
  upload: 'M12 20V9M7 14l5-5 5 5M5 4h14',
  more: 'M5 12h.01M12 12h.01M19 12h.01',
  columns: 'M4 5h16v14H4zM9.5 5v14M14.5 5v14',
  mic: 'M12 4a3 3 0 0 0-3 3v5a3 3 0 0 0 6 0V7a3 3 0 0 0-3-3zM6 11a6 6 0 0 0 12 0M12 17v3',
  wave: 'M3 12h2M7 8v8M11 5v14M15 9v6M19 11v2M21 12h0',
  scan: 'M4 8V5h3M17 5h3v3M20 16v3h-3M7 19H4v-3M8 12h8',
  chat: 'M5 5h14v10H9l-4 4z',
  file: 'M7 3h7l5 5v13H7zM14 3v5h5',
  play: 'M8 5.5v13l10.5-6.5z',
  pause: 'M9 6v12M15 6v12',
  eye: 'M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z',
  sidebar: 'M4 5h16v14H4zM9.5 5v14',
  slash: 'M15 4 9 20',
  bolt: 'M13 3 5 14h6l-1 7 8-11h-6z',
  user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4.5 20a7.5 7.5 0 0 1 15 0',
  compact: 'M12 3v6M9 6l3 3 3-3M12 21v-6M9 18l3-3 3 3M4 12h16',
  eyeOff: 'M3 3l18 18M10.6 5.1A10.6 10.6 0 0 1 12 5c6.4 0 10 7 10 7a17 17 0 0 1-3 3.9M6.6 6.6A16.6 16.6 0 0 0 2 12s3.6 7 10 7a9.7 9.7 0 0 0 5.4-1.6M9.9 9.9a3 3 0 0 0 4.2 4.2',
} as const

export type IconName = keyof typeof PATHS

export function Icon({ name, size = 18 }: { name: IconName; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={PATHS[name]} />
    </svg>
  )
}

// EVREN-Hilal logosu (docs/brand). 24 pikselden küçük boyutlarda kalın çizgili küçük sürüm kullanılır.
const LOGO_LARGE =
  'M499 164.5C300 169 122 328 122 523C122 578 135.5 624 161 675C253 652 318 633 377 605C484 554 576 463 651 381C664 415 668 478 671 560C678 344 692 331 850 324C690 317 677 305 668 124C659 305 644 317 489 324C583 328 621 332 642 365C584 475 374 610 266 621C232 570 213 517 213 462C213 309 345 183 499 164.5ZM174 697.5L337 631L292 656C346 728 439 773.5 526 773.5C659 773.5 770 678 795 547C770 727 619 860 453 860C341 860 232 797 174 697.5Z'
const LOGO_SMALL =
  'M523 138C303 139 103 302 103 523C103 568 110 607 127 648C302 604 487 529 645 419C662 452 671 505 674 564C702 401 731 359 871 324C731 296 700 250 670 102C640 250 608 296 464 324C528 337 576 352 603 375C506 471 370 544 288 566C263 531 253 490 253 451C253 305 368 182 523 138ZM167 723L309 658C369 709 448 738 526 738C653 738 763 665 818 530C788 733 629 883 450 883C329 883 228 810 167 723Z'

/** Uygulama işareti: EVREN-Hilal, logonun mavi gradyanıyla. */
export function Mark({ size = 28, className }: { size?: number; className?: string }) {
  const id = `evren-nova-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`
  return (
    <svg width={size} height={size} viewBox="78 84 816 816" aria-hidden="true" className={className}>
      <defs>
        <linearGradient id={id} gradientUnits="userSpaceOnUse" x1="384" y1="179" x2="560" y2="869">
          <stop stopColor="#68EAF9" />
          <stop offset=".27" stopColor="#32BCFF" />
          <stop offset=".56" stopColor="#008AF8" />
          <stop offset=".78" stopColor="#0063FF" />
          <stop offset="1" stopColor="#7561FA" />
        </linearGradient>
      </defs>
      <path fill={`url(#${id})`} d={size < 24 ? LOGO_SMALL : LOGO_LARGE} />
    </svg>
  )
}

/** Gönder tuşu: basık, ">" gibi duran hilal ve önünde dört köşeli yıldız. */
export function SendMark({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">
      <path d="M9 4.5Q20.5 7.5 20.5 12Q20.5 16.5 9 19.5Q15.5 15.5 15.5 12Q15.5 8.5 9 4.5Z" />
      <path d="M7 8.6L7.9 11.1L10.4 12L7.9 12.9L7 15.4L6.1 12.9L3.6 12L6.1 11.1Z" />
    </svg>
  )
}
