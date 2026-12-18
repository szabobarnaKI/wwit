// 0.1.42 (Barna 2026-12-15: "Change the language selector to a single flag-button, that leads to a language selector
// popup"): flag pictures as inline SVG (emoji flags do not show on Windows). Every call gets its own clip-path id,
// so the same flag can be on screen twice (start-screen button and popup).
let uid = 0;
export function flagSvg(lang) {
  const id = `fc${++uid}`;
  const F = {
    en: `<svg viewBox="0 0 60 30" aria-hidden="true"><clipPath id="${id}"><path d="M30 15h30v15zv15H0zH0V0zV0h30z"/></clipPath><path d="M0 0v30h60V0z" fill="#012169"/><path d="M0 0l60 30m0-30L0 30" stroke="#fff" stroke-width="6"/><path d="M0 0l60 30m0-30L0 30" clip-path="url(#${id})" stroke="#C8102E" stroke-width="4"/><path d="M30 0v30M0 15h60" stroke="#fff" stroke-width="10"/><path d="M30 0v30M0 15h60" stroke="#C8102E" stroke-width="6"/></svg>`,
    sv: '<svg viewBox="0 0 16 10" aria-hidden="true"><path d="M0 0h16v10H0z" fill="#006AA7"/><path d="M5 0h2v10H5zM0 4h16v2H0z" fill="#FECC02"/></svg>',
    nb: '<svg viewBox="0 0 22 16" aria-hidden="true"><path d="M0 0h22v16H0z" fill="#BA0C2F"/><path d="M6 0h4v16H6zM0 6h22v4H0z" fill="#fff"/><path d="M7 0h2v16H7zM0 7h22v2H0z" fill="#00205B"/></svg>',
    da: '<svg viewBox="0 0 37 28" aria-hidden="true"><path d="M0 0h37v28H0z" fill="#C8102E"/><path d="M12 0h4v28h-4zM0 12h37v4H0z" fill="#fff"/></svg>',
    hu: '<svg viewBox="0 0 6 3" aria-hidden="true"><path d="M0 0h6v1H0z" fill="#CD2A3E"/><path d="M0 1h6v1H0z" fill="#fff"/><path d="M0 2h6v1H0z" fill="#436F4D"/></svg>',
  };
  return F[lang] ?? F.en;
}
