/* Office Madness — original vector art: scene backdrops, character busts, props. */
(function (root) {
  const OM = (root.OM = root.OM || {});

  const P = {
    ink: '#1d1a24', wall: '#e9e1d3', carpet: '#5b6b7a', desk: '#c79a63',
    red: '#ff4b3e', yellow: '#ffd23f', screen: '#7fd1ff', skin: '#f2c9a0', skin2: '#e0ad82',
  };

  function windowLights(x, y, cols, rows, seed) {
    let s = '';
    for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
      const on = ((i * 7 + j * 13 + seed) % 5) > 1;
      s += `<rect x="${x + i * 11}" y="${y + j * 14}" width="7" height="9" rx="1" fill="${on ? '#ffe9a3' : '#3a3550'}"/>`;
    }
    return s;
  }

  const scenes = {
    title: () => `
      <defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff8a5c"/><stop offset=".6" stop-color="#ffc36b"/><stop offset="1" stop-color="#ffe2a8"/></linearGradient></defs>
      <rect width="400" height="220" fill="url(#sky)"/>
      <circle cx="320" cy="150" r="34" fill="#fff3c4" opacity=".8"/>
      <rect x="10" y="70" width="70" height="150" fill="#4a3f63"/>${windowLights(16, 80, 5, 9, 1)}
      <rect x="95" y="30" width="95" height="190" fill="#2f2945"/>${windowLights(103, 40, 7, 12, 3)}
      <rect x="205" y="90" width="60" height="130" fill="#4a3f63"/>${windowLights(211, 100, 4, 8, 5)}
      <rect x="280" y="55" width="110" height="165" fill="#3a3352"/>${windowLights(288, 64, 8, 11, 2)}
      <rect x="0" y="200" width="400" height="20" fill="#2a2438"/>`,

    'bedroom-night': () => `
      <rect width="400" height="220" fill="#27304d"/>
      <rect x="250" y="22" width="110" height="80" rx="4" fill="#1a2038" stroke="#3d4870" stroke-width="5"/>
      <circle cx="320" cy="50" r="16" fill="#f5efc8"/><circle cx="313" cy="46" r="15" fill="#1a2038"/>
      <line x1="305" y1="22" x2="305" y2="102" stroke="#3d4870" stroke-width="4"/>
      <rect x="20" y="130" width="250" height="60" rx="10" fill="#4f5d8c"/>
      <rect x="20" y="118" width="70" height="30" rx="12" fill="#e8e3f0"/>
      <rect x="80" y="125" width="190" height="45" rx="10" fill="#6e7fb8"/>
      <rect x="290" y="140" width="50" height="50" rx="4" fill="#3b3352"/>
      <rect x="302" y="128" width="26" height="14" rx="3" fill="#ff4b3e"/><text x="315" y="139" font-size="9" text-anchor="middle" fill="#fff" font-family="Chakra Petch, sans-serif">07:00</text>
      <rect x="0" y="190" width="400" height="30" fill="#1c2238"/>`,

    bedroom: () => `
      <rect width="400" height="220" fill="#f1d9b5"/>
      <rect x="250" y="22" width="110" height="80" rx="4" fill="#bfe6ff" stroke="#fff" stroke-width="5"/>
      <circle cx="335" cy="45" r="14" fill="#fff2a8"/>
      <rect x="20" y="130" width="250" height="60" rx="10" fill="#d98c6b"/>
      <rect x="20" y="118" width="70" height="30" rx="12" fill="#fff"/>
      <rect x="80" y="125" width="190" height="45" rx="10" fill="#f0a77f"/>
      <rect x="0" y="190" width="400" height="30" fill="#c79a63"/>`,

    street: () => `
      <rect width="400" height="220" fill="#bfe3f2"/>
      <rect x="0" y="40" width="80" height="140" fill="#d9a27e"/>${windowLights(8, 50, 6, 8, 4)}
      <rect x="85" y="20" width="90" height="160" fill="#9fb6c9"/>${windowLights(92, 30, 7, 10, 6)}
      <rect x="180" y="55" width="70" height="125" fill="#e8c46d"/>${windowLights(186, 64, 5, 7, 7)}
      <rect x="0" y="180" width="400" height="40" fill="#6d6875"/>
      <rect x="0" y="176" width="400" height="6" fill="#a8a3ad"/>
      <rect x="265" y="105" width="125" height="62" rx="8" fill="#ff4b3e"/>
      <rect x="275" y="113" width="100" height="22" rx="3" fill="#bfe6ff"/>
      <rect x="265" y="145" width="125" height="6" fill="#ffd23f"/>
      <circle cx="292" cy="170" r="10" fill="#1d1a24"/><circle cx="365" cy="170" r="10" fill="#1d1a24"/>
      <rect x="248" y="90" width="5" height="90" fill="#555"/><rect x="236" y="84" width="30" height="18" rx="3" fill="#2a8c5a"/>
      <text x="251" y="97" font-size="8" fill="#fff" text-anchor="middle" font-family="sans-serif">巴士站</text>`,

    office: () => `
      <rect width="400" height="220" fill="${P.wall}"/>
      <rect x="0" y="0" width="400" height="14" fill="#d6ccbb"/>
      <rect x="40" y="6" width="90" height="5" rx="2" fill="#fffbe6"/><rect x="250" y="6" width="90" height="5" rx="2" fill="#fffbe6"/>
      <rect x="300" y="30" width="70" height="28" rx="4" fill="#1d1a24"/><text x="335" y="50" font-size="15" text-anchor="middle" fill="#ff4b3e" font-family="Chakra Petch, sans-serif" class="wallclock">09:00</text>
      <rect x="20" y="40" width="90" height="60" rx="3" fill="#fff" stroke="#bbb"/>
      <text x="65" y="58" font-size="9" text-anchor="middle" fill="#555" font-family="sans-serif">本季 KPI</text>
      <polyline points="30,90 50,82 66,86 82,70 100,64" fill="none" stroke="#ff4b3e" stroke-width="2.5"/>
      <rect x="0" y="150" width="400" height="70" fill="${P.carpet}"/>
      <rect x="30" y="120" width="160" height="14" fill="${P.desk}"/><rect x="40" y="134" width="8" height="40" fill="#9a7447"/><rect x="172" y="134" width="8" height="40" fill="#9a7447"/>
      <rect x="70" y="84" width="70" height="40" rx="3" fill="#2a2a35"/><rect x="75" y="89" width="60" height="30" fill="${P.screen}"/>
      <rect x="100" y="124" width="10" height="4" fill="#2a2a35"/>
      <rect x="230" y="96" width="150" height="60" fill="#8b98a8"/><rect x="230" y="96" width="150" height="6" fill="#6e7b8b"/>
      <circle cx="160" cy="114" r="6" fill="#fff"/><rect x="155" y="114" width="10" height="7" fill="#fff"/>`,

    pantry: () => `
      <rect width="400" height="220" fill="#dfeae6"/>
      <rect x="20" y="40" width="70" height="140" rx="6" fill="#f7f7f7" stroke="#c9d3cf" stroke-width="3"/>
      <rect x="80" y="70" width="4" height="30" fill="#aaa"/>
      <rect x="110" y="110" width="180" height="12" fill="#c79a63"/><rect x="110" y="122" width="180" height="58" fill="#b7895a"/>
      <rect x="140" y="78" width="40" height="32" rx="4" fill="#3b3352"/><rect x="150" y="96" width="20" height="10" fill="#ffd23f"/>
      <rect x="215" y="92" width="16" height="18" rx="2" fill="#fff"/><rect x="240" y="92" width="16" height="18" rx="2" fill="#ff4b3e"/>
      <rect x="310" y="30" width="70" height="50" rx="3" fill="#fff" stroke="#bbb"/>
      <text x="345" y="50" font-size="8" text-anchor="middle" fill="#555" font-family="sans-serif">請自己洗杯</text>
      <text x="345" y="64" font-size="8" text-anchor="middle" fill="#ff4b3e" font-family="sans-serif">— 管理層</text>
      <rect x="0" y="180" width="400" height="40" fill="#b9c7c2"/>`,

    home: () => `
      <rect width="400" height="220" fill="#3d3456"/>
      <rect x="40" y="40" width="120" height="70" rx="4" fill="#1b1a26"/><rect x="46" y="46" width="108" height="58" fill="#6f8cff" opacity=".85"/>
      <rect x="90" y="110" width="20" height="12" fill="#1b1a26"/>
      <rect x="200" y="120" width="170" height="50" rx="14" fill="#c7643f"/><rect x="200" y="105" width="170" height="30" rx="12" fill="#de7a52"/>
      <circle cx="320" cy="55" r="22" fill="#ffd23f" opacity=".85"/><rect x="316" y="77" width="8" height="40" fill="#6a5f80"/>
      <rect x="0" y="170" width="400" height="50" fill="#2b2540"/>`,

    lift: () => `
      <rect width="400" height="220" fill="#cfc8bb"/>
      <rect x="120" y="30" width="160" height="170" fill="#8c8c96"/>
      <rect x="130" y="40" width="68" height="160" fill="#b9bcc6"/><rect x="202" y="40" width="68" height="160" fill="#b9bcc6"/>
      <rect x="185" y="12" width="30" height="14" rx="3" fill="#1d1a24"/><text x="200" y="23" font-size="10" text-anchor="middle" fill="#ffd23f" font-family="Chakra Petch, sans-serif">G ▼</text>
      <circle cx="300" cy="110" r="8" fill="#ffd23f" stroke="#555" stroke-width="2"/>
      <rect x="0" y="200" width="400" height="20" fill="#7a7468"/>`,
  };

  /* character busts, drawn in a 120×140 box */
  const busts = {
    me: `<ellipse cx="60" cy="132" rx="46" ry="34" fill="#3d7bd9"/><rect x="52" y="86" width="16" height="16" fill="${P.skin2}"/>
         <circle cx="60" cy="62" r="30" fill="${P.skin}"/><path d="M30 58 Q34 28 62 30 Q88 30 90 58 Q80 44 62 44 Q42 44 30 58Z" fill="#2b2230"/>
         <circle cx="49" cy="64" r="3.5" fill="#1d1a24"/><circle cx="71" cy="64" r="3.5" fill="#1d1a24"/><path d="M52 78 Q60 82 68 78" stroke="#1d1a24" stroke-width="2.5" fill="none"/>
         <path d="M44 56 l10 3 M76 56 l-10 3" stroke="#1d1a24" stroke-width="2"/>`,
    wong: `<ellipse cx="60" cy="132" rx="50" ry="36" fill="#2e3440"/><path d="M54 100 L60 132 L66 100Z" fill="#ff4b3e"/><path d="M46 98 L60 106 L74 98" fill="#fff"/>
         <circle cx="60" cy="62" r="32" fill="${P.skin}"/><path d="M28 60 Q30 40 40 36 L42 52 Z M92 60 Q90 40 80 36 L78 52Z" fill="#555"/>
         <circle cx="47" cy="62" r="9" fill="none" stroke="#1d1a24" stroke-width="2.5"/><circle cx="73" cy="62" r="9" fill="none" stroke="#1d1a24" stroke-width="2.5"/><line x1="56" y1="62" x2="64" y2="62" stroke="#1d1a24" stroke-width="2.5"/>
         <circle cx="47" cy="62" r="2.5" fill="#1d1a24"/><circle cx="73" cy="62" r="2.5" fill="#1d1a24"/>
         <path d="M42 80 Q60 96 78 80 Q60 88 42 80Z" fill="#fff" stroke="#1d1a24" stroke-width="2"/>`,
    may: `<path d="M22 70 Q20 24 60 24 Q100 24 98 70 L98 120 L22 120Z" fill="#3a2a2a"/>
         <ellipse cx="60" cy="134" rx="46" ry="34" fill="#8e5cc7"/><rect x="52" y="86" width="16" height="16" fill="${P.skin2}"/>
         <circle cx="60" cy="64" r="29" fill="${P.skin}"/><path d="M31 60 Q36 32 62 34 Q86 36 90 60 Q70 46 50 44 Q40 50 31 60Z" fill="#3a2a2a"/>
         <circle cx="49" cy="66" r="3.5" fill="#1d1a24"/><circle cx="71" cy="66" r="3.5" fill="#1d1a24"/><path d="M53 79 Q60 83 67 79" stroke="#1d1a24" stroke-width="2.5" fill="none"/>
         <rect x="40" y="58" width="18" height="12" rx="3" fill="none" stroke="#1d1a24" stroke-width="2"/><rect x="62" y="58" width="18" height="12" rx="3" fill="none" stroke="#1d1a24" stroke-width="2"/>`,
    keung: `<ellipse cx="60" cy="136" rx="56" ry="40" fill="#e08a1e"/><path d="M48 98 L60 110 L72 98" fill="#fff"/>
         <circle cx="60" cy="64" r="34" fill="${P.skin}"/><path d="M28 54 Q34 28 62 28 Q90 30 92 54 Q76 40 60 40 Q42 40 28 54Z" fill="#1d1a24"/>
         <path d="M44 64 q5 -5 10 0 M66 64 q5 -5 10 0" stroke="#1d1a24" stroke-width="3" fill="none"/>
         <path d="M48 82 Q60 92 72 82" stroke="#1d1a24" stroke-width="3" fill="none"/><circle cx="40" cy="76" r="5" fill="#f2a38a" opacity=".7"/><circle cx="80" cy="76" r="5" fill="#f2a38a" opacity=".7"/>
         <rect x="92" y="108" width="20" height="24" rx="4" fill="#fff" stroke="#1d1a24" stroke-width="2"/>`,
    jason: `<ellipse cx="60" cy="134" rx="48" ry="34" fill="#1f6f8b"/><path d="M48 100 L60 112 L72 100" fill="#fff"/>
         <circle cx="60" cy="62" r="29" fill="${P.skin}"/><path d="M30 56 Q30 26 62 26 Q94 28 90 56 Q84 36 70 40 Q50 30 30 56Z" fill="#3a2a1a"/>
         <path d="M42 60 l12 -3 M78 60 l-12 -3" stroke="#1d1a24" stroke-width="3"/><circle cx="49" cy="66" r="3" fill="#1d1a24"/><circle cx="71" cy="66" r="3" fill="#1d1a24"/>
         <path d="M50 79 Q62 84 72 76" stroke="#1d1a24" stroke-width="3" fill="none"/>`,
    ling: `<path d="M24 64 Q22 20 60 22 Q98 20 96 64 L92 92 L28 92Z" fill="#e0662b"/>
         <ellipse cx="60" cy="134" rx="46" ry="34" fill="#2f9a5c"/><rect x="52" y="86" width="16" height="16" fill="${P.skin2}"/>
         <circle cx="60" cy="64" r="28" fill="${P.skin}"/><path d="M32 56 Q40 34 64 36 Q84 38 88 56 Q72 48 54 46 Q42 48 32 56Z" fill="#e0662b"/>
         <circle cx="49" cy="66" r="3.5" fill="#1d1a24"/><circle cx="71" cy="66" r="3.5" fill="#1d1a24"/><ellipse cx="60" cy="80" rx="6" ry="4" fill="#1d1a24"/>
         <rect x="84" y="20" width="6" height="30" rx="3" fill="#ffd23f" transform="rotate(25 87 35)"/>`,
    hr: `<rect x="20" y="20" width="80" height="100" rx="8" fill="#fff" stroke="#1d1a24" stroke-width="3"/>
         <path d="M20 28 L60 66 L100 28" fill="none" stroke="#1d1a24" stroke-width="3"/>
         <path d="M48 92 q12 -14 24 0 q-12 12 -12 18 q0 -6 -12 -18Z" fill="#ff4b3e"/>`,
  };

  OM.art = {
    P,
    scene(name) { return `<svg viewBox="0 0 400 220" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${(scenes[name] || scenes.office)()}</svg>`; },
    bust(id) { return busts[id] ? `<svg viewBox="0 0 120 140" aria-hidden="true">${busts[id]}</svg>` : ''; },
  };
})(typeof window !== 'undefined' ? window : globalThis);
