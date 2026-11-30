import * as stylex from '@stylexjs/stylex';

export interface CortexLogoProps {
  size?: 'sm' | 'md' | 'lg' | 'hero';
  showBadge?: boolean;
}

const styles = stylex.create({
  wrapper: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 'var(--spacing-2)',
    color: 'var(--color-text-primary)',
    userSelect: 'none',
  },
  svgSm: {
    height: '20px',
    width: 'auto',
    display: 'block',
  },
  svgMd: {
    height: '26px',
    width: 'auto',
    display: 'block',
  },
  svgLg: {
    height: '38px',
    width: 'auto',
    display: 'block',
  },
  svgHero: {
    height: '56px',
    width: 'auto',
    display: 'block',
  },
});

const sizeStyleMap = {
  sm: styles.svgSm,
  md: styles.svgMd,
  lg: styles.svgLg,
  hero: styles.svgHero,
} as const;

/**
 * Wordmark tipografico exclusivo do Cortex.
 * Desenhado com formas geometricas monoliticas, cantos arredondados e recortes
 * sinapticos de espaco negativo que remetem a sabedoria e conhecimento.
 */
export function CortexLogo({ size = 'md' }: CortexLogoProps) {
  return (
    <span {...stylex.props(styles.wrapper)}>
      <svg
        viewBox="0 0 388 84"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        role="img"
        aria-label="Cortex"
        {...stylex.props(sizeStyleMap[size])}
      >
        {/* c: arco robusto com chanfro sinaptico interno */}
        <path
          fillRule="evenodd"
          clipRule="evenodd"
          d="M36 14C16 14 4 26 4 42C4 58 16 70 36 70H53C58 70 61 66 61 61V54C61 50 58 47 54 47H37C31 47 27 45 27 42C27 39 31 37 37 37H54C58 37 61 34 61 30V23C61 18 58 14 53 14H36ZM18 42C18 35 23 30 30 30C24 33 21 37 21 42C21 47 24 51 30 54C23 54 18 49 18 42Z"
          fill="currentColor"
        />

        {/* o: monobloco arredondado com "olho da sabedoria" (vesica piscis) central */}
        <path
          fillRule="evenodd"
          clipRule="evenodd"
          d="M99 14C78 14 67 25 67 42C67 59 78 70 99 70C120 70 131 59 131 42C131 25 120 14 99 14ZM99 28C91 33 88 38 88 42C88 46 91 51 99 56C107 51 110 46 110 42C110 38 107 33 99 28Z"
          fill="currentColor"
        />

        {/* r: haste forte com entalhe organico superior e ombro arredondado */}
        <path
          d="M138 22C138 17.5 141.5 14 146 14H154C157 14 159.5 15.8 161 18.5C163.5 22.8 168 23.2 170.5 19C172.3 16 175.4 14 179.5 14H185C190.5 14 194 17.5 194 23V31C194 35.5 190.5 39 185 39H176C168.5 39 164 43.5 164 51V62C164 66.5 160.5 70 156 70H146C141.5 70 138 66.5 138 62V22Z"
          fill="currentColor"
        />

        {/* t: coluna da sabedoria com juncao sinaptica na barra superior */}
        <path
          d="M214 6C214 2.5 217 0 220.5 0H231.5C235 0 238 2.5 238 6V14H249C253.5 14 257 17.5 257 22V26C257 30.5 253.5 34 249 34H238V44C238 48 240.5 50 245.5 50H250C254 50 257 53 257 57V62C257 66.5 253.5 70 248.5 70H236C221 70 214 62 214 48V34H205C200.5 34 197 30.5 197 26V22C197 17.5 200.5 14 205 14H214V6Z"
          fill="currentColor"
        />

        {/* e: arco fechado com fenda sinaptica e barra mediana arredondada */}
        <path
          fillRule="evenodd"
          clipRule="evenodd"
          d="M294 14C274 14 263 25 263 42C263 59 274 70 295 70H312C317 70 320 66.5 320 62V57C320 53 317 50 312.5 50H296C290 50 286 48 285 45H314C319.5 45 323 41.5 323 36C323 22 312 14 294 14ZM285 33C286 29 290 27 294 27C299 27 302 29.5 303 33H285Z"
          fill="currentColor"
        />

        {/* x: quatro petalas convergentes formando nucleo neural de sabedoria */}
        <path
          fillRule="evenodd"
          clipRule="evenodd"
          d="M332 14C327 14 324 18 326 23L338 42L326 61C324 66 327 70 332 70H344C348 70 351 68 353 64L356 58L359 64C361 68 364 70 368 70H380C385 70 388 66 386 61L374 42L386 23C388 18 385 14 380 14H368C364 14 361 16 359 20L356 26L353 20C351 16 348 14 344 14H332ZM356 35C359.5 35 362 38 362 42C362 46 359.5 49 356 49C352.5 49 350 46 350 42C350 38 352.5 35 356 35Z"
          fill="currentColor"
        />
      </svg>
    </span>
  );
}
