/* Office Madness — tunable values. Everything balance-related lives here.
   These are prototype placeholders, not final tuning. */
(function (root) {
  const OM = (root.OM = root.OM || {});

  OM.CONFIG = {
    start: {
      money: 1000,
      energy: 90,
      trust: 50,        // 黃經理 professional trust, 0–100
      mayRel: 20,       // relationship with May, 0–100
      keungRel: 15,     // relationship with 肥強
      analysis: 20,     // Analysis / Mathematics skill, 0–100
      merit: 0,
      warnings: 0,
    },
    maxWarnings: 3,     // reaching this = fired (Game Over)

    clock: {
      wake: 7 * 60,            // alarm rings at 07:00
      ready: 30,               // minutes to wash / dress
      busCommute: 75,          // leave home → office by bus
      missedBusDelay: 20,      // waiting for the next bus
      taxiCommute: 50,         // leave home → office by taxi (after missing the bus)
      taxiWaste: 5,            // minutes lost before hailing a taxi
      homeCommute: 70,         // office → home in the evening
      workStart: 9 * 60,
      lunchStart: 12 * 60,
      lunchEnd: 13 * 60,
      assignTime: 17 * 60 + 55,
      offTime: 18 * 60,
      latestBed: 26 * 60,      // 02:00 next day — forced to sleep
      firstNightBed: 23 * 60 + 30,
    },

    sleep: {
      idealHours: 8,
      mosquitoBitePenalty: 30,   // sleep score lost to a mosquito bite
      // sleep score → level 0 good, 1 mild, 2 poor, 3 very poor
      thresholds: [85, 65, 45],
      blurPx: [0, 2.2, 4.6, 7.5],
      levelNames: ['瞓得好', '有啲唔夠瞓', '好眼瞓', '殘到爆'],
    },

    lateness: [
      { max: 0, trust: 0, warning: 0, label: '準時' },
      { max: 10, trust: -2, warning: 0, label: '遲咗少少' },
      { max: 30, trust: -5, warning: 0, label: '遲到' },
      { max: 9999, trust: -8, warning: 1, label: '嚴重遲到' },
    ],

    work: {
      baseEff: 0.5,            // efficiency = baseEff + perf (perf 0..1) → 0.5–1.5
      autoEff: 0.75,           // "hea 做" without playing the mini game
      homeEffMult: 0.9,        // TV, bed, family…
      lowEnergy: 35,           // below this, efficiency × lowEnergyMult
      lowEnergyMult: 0.75,
      drainPerHour: 4,         // energy cost of office hours
      otDrainPerHour: 7,       // energy cost after 18:00
      minEnergyToWork: 10,
      otSession: 90,           // minutes represented by one overtime session
      analysisPerSession: 2,   // skill gained per played session
      hintAt: 30,              // Analysis ≥ this: one wrong answer greyed out
    },

    prices: {
      bus: 10,
      taxi: 95,
      lunchMay: 60,
      lunchKeung: 55,
      dinner: 45,
      repellent: 45,
      smartAlarm: 380,
      course: 180,
      drinks: 160,
    },

    mosquitoNights: [
      { max: 6, spawnEvery: 1.3, speed: [100, 145] },
      { max: 7, spawnEvery: 1.15, speed: [110, 160] },
      { max: 8, spawnEvery: 1.0, speed: [120, 170] },
      { max: 9, spawnEvery: 0.9, speed: [130, 180] },
    ],

    bus: [ // per day (index 0 = Day 1)
      { slack: 5.5, gap: [215, 290] },
      { slack: 4.6, gap: [195, 265] },
      { slack: 3.8, gap: [175, 240] },
    ],
  };
})(typeof window !== 'undefined' ? window : globalThis);
