// Hand-crafted educational vector doodles (0..100 coordinate space) and Parametric Stickman Rig poses.

export const DOODLES = {
  atom_orbit: {
    label: 'الذرة والمدارات',
    paths: [
      { d: 'M 50 50 m -8 0 a 8 8 0 1 0 16 0 a 8 8 0 1 0 -16 0', fill: 'accent', color: 'accent' },
      { d: 'M 10 50 A 40 16 30 1 0 90 50 A 40 16 30 1 0 10 50', color: 'teal' },
      { d: 'M 10 50 A 40 16 -30 1 0 90 50 A 40 16 -30 1 0 10 50', color: 'purple' },
      { d: 'M 50 10 A 16 40 0 1 0 50 90 A 16 40 0 1 0 50 10', color: 'orange' }
    ]
  },
  beaker_reaction: {
    label: 'تفاعل كيميائي',
    paths: [
      { d: 'M 36 14 L 64 14 M 40 14 L 40 38 L 22 82 Q 20 88 28 88 L 72 88 Q 80 88 78 82 L 60 38 L 60 14', color: 'ink' },
      { d: 'M 28 66 Q 50 60 72 66 L 76 82 Q 77 86 71 86 L 29 86 Q 23 86 24 82 Z', fill: 'teal', color: 'teal' },
      { d: 'M 45 50 m -3 0 a 3 3 0 1 0 6 0 a 3 3 0 1 0 -6 0', color: 'orange' },
      { d: 'M 56 42 m -2.5 0 a 2.5 2.5 0 1 0 5 0 a 2.5 2.5 0 1 0 -5 0', color: 'orange' },
      { d: 'M 49 28 m -2 0 a 2 2 0 1 0 4 0 a 2 2 0 1 0 -4 0', color: 'orange' }
    ]
  },
  balance_scale: {
    label: 'الميزان والتوازن',
    paths: [
      { d: 'M 50 16 L 50 84 M 30 84 L 70 84', color: 'ink' },
      { d: 'M 16 32 L 84 32', color: 'orange' },
      { d: 'M 16 32 L 10 60 L 24 60 Z', color: 'teal' },
      { d: 'M 84 32 L 76 60 L 90 60 Z', color: 'teal' },
      { d: 'M 10 60 Q 17 70 24 60', fill: 'teal', color: 'teal' },
      { d: 'M 76 60 Q 83 70 90 60', fill: 'teal', color: 'teal' }
    ]
  },
  lightbulb_idea: {
    label: 'فكرة وإلهام',
    paths: [
      { d: 'M 50 18 C 33 18 24 30 24 44 C 24 54 32 60 36 68 L 64 68 C 68 60 76 54 76 44 C 76 30 67 18 50 18 Z', fill: 'yellow', color: 'orange' },
      { d: 'M 38 74 L 62 74 M 40 81 L 60 81 M 44 88 L 56 88', color: 'ink' },
      { d: 'M 50 6 L 50 12 M 20 18 L 25 23 M 80 18 L 75 23 M 10 44 L 16 44 M 84 44 L 90 44', color: 'orange' }
    ]
  },
  circuit_bulb: {
    label: 'دائرة كهربائية',
    paths: [
      { d: 'M 20 26 L 80 26 L 80 76 L 20 76 Z', color: 'ink' },
      { d: 'M 50 26 m -12 0 a 12 12 0 1 0 24 0 a 12 12 0 1 0 -24 0', fill: 'yellow', color: 'orange' },
      { d: 'M 42 76 L 42 68 M 58 76 L 58 64', color: 'teal' }
    ]
  },
  cpu_chip: {
    label: 'المعالج والبيانات',
    paths: [
      { d: 'M 28 28 L 72 28 L 72 72 L 28 72 Z', fill: 'teal', color: 'ink' },
      { d: 'M 40 40 L 60 40 L 60 60 L 40 60 Z', color: 'orange' },
      { d: 'M 38 14 L 38 28 M 50 14 L 50 28 M 62 14 L 62 28', color: 'ink' },
      { d: 'M 38 72 L 38 86 M 50 72 L 50 86 M 62 72 L 62 86', color: 'ink' },
      { d: 'M 14 38 L 28 38 M 14 50 L 28 50 M 14 62 L 28 62', color: 'ink' },
      { d: 'M 72 38 L 86 38 M 72 50 L 86 50 M 72 62 L 86 62', color: 'ink' }
    ]
  },
  dna_helix: {
    label: 'الحمض النووي',
    paths: [
      { d: 'M 30 12 Q 70 30 30 50 Q 70 70 30 88', color: 'teal' },
      { d: 'M 70 12 Q 30 30 70 50 Q 30 70 70 88', color: 'purple' },
      { d: 'M 38 22 L 62 22 M 38 38 L 62 38 M 38 62 L 62 62 M 38 78 L 62 78', color: 'orange' }
    ]
  },
  rocket_force: {
    label: 'قوة وانطلاق',
    paths: [
      { d: 'M 50 10 C 66 26 68 54 60 72 L 40 72 C 32 54 34 26 50 10 Z', fill: 'teal', color: 'ink' },
      { d: 'M 40 56 L 26 72 L 40 70 Z', color: 'orange' },
      { d: 'M 60 56 L 74 72 L 60 70 Z', color: 'orange' },
      { d: 'M 50 38 m -6 0 a 6 6 0 1 0 12 0 a 6 6 0 1 0 -12 0', color: 'ink' },
      { d: 'M 44 74 L 50 92 L 56 74', color: 'orange' }
    ]
  },
  exam_trap_warning: {
    label: 'تنبيه فخ امتحان',
    paths: [
      { d: 'M 50 14 L 88 82 L 12 82 Z', fill: 'yellow', color: 'orange' },
      { d: 'M 50 36 L 50 60', color: 'ink' },
      { d: 'M 50 70 m -3 0 a 3 3 0 1 0 6 0 a 3 3 0 1 0 -6 0', fill: 'ink', color: 'ink' }
    ]
  },
  book_open: {
    label: 'كتاب ومراجعة',
    paths: [
      { d: 'M 50 26 Q 30 18 14 26 L 14 78 Q 30 70 50 78 Q 70 70 86 78 L 86 26 Q 70 18 50 26 Z', color: 'ink' },
      { d: 'M 50 26 L 50 78', color: 'ink' },
      { d: 'M 22 38 L 42 36 M 22 48 L 42 46 M 58 36 L 78 38 M 58 46 L 78 48', color: 'teal' }
    ]
  },
  gear_system: {
    label: 'آلية ونظام',
    paths: [
      { d: 'M 50 50 m -18 0 a 18 18 0 1 0 36 0 a 18 18 0 1 0 -36 0', color: 'teal' },
      { d: 'M 50 50 m -7 0 a 7 7 0 1 0 14 0 a 7 7 0 1 0 -14 0', color: 'ink' },
      { d: 'M 50 22 L 50 30 M 50 70 L 50 78 M 22 50 L 30 50 M 70 50 L 78 50 M 30 30 L 36 36 M 64 64 L 70 70 M 70 30 L 64 36 M 36 64 L 30 70', color: 'orange' }
    ]
  },
  graph_up: {
    label: 'نمو ونتيجة',
    paths: [
      { d: 'M 16 18 L 16 84 L 86 84', color: 'ink' },
      { d: 'M 22 72 L 42 54 L 58 62 L 80 26', color: 'teal' },
      { d: 'M 68 26 L 80 26 L 80 38', color: 'orange' }
    ]
  },
  magnet_field: {
    label: 'مغناطيس ومجال',
    paths: [
      { d: 'M 26 24 L 26 56 A 24 24 0 0 0 74 56 L 74 24 L 60 24 L 60 56 A 10 10 0 0 1 40 56 L 40 24 Z', color: 'ink' },
      { d: 'M 26 24 L 40 24 L 40 36 L 26 36 Z', fill: 'orange', color: 'orange' },
      { d: 'M 60 24 L 74 24 L 74 36 L 60 36 Z', fill: 'teal', color: 'teal' }
    ]
  },
  clock_time: {
    label: 'الزمن والسرعة',
    paths: [
      { d: 'M 50 50 m -32 0 a 32 32 0 1 0 64 0 a 32 32 0 1 0 -64 0', color: 'ink' },
      { d: 'M 50 50 L 50 28 M 50 50 L 66 58', color: 'orange' },
      { d: 'M 50 50 m -3 0 a 3 3 0 1 0 6 0 a 3 3 0 1 0 -6 0', fill: 'ink', color: 'ink' }
    ]
  },
  earth_globe: {
    label: 'الكرة الأرضية',
    paths: [
      { d: 'M 50 50 m -32 0 a 32 32 0 1 0 64 0 a 32 32 0 1 0 -64 0', color: 'teal' },
      { d: 'M 18 50 L 82 50 M 50 18 L 50 82', color: 'ink' },
      { d: 'M 50 18 A 16 32 0 0 1 50 82 A 16 32 0 0 1 50 18', color: 'ink' }
    ]
  },
  triangle_math: {
    label: 'هندسة ومثلثات',
    paths: [
      { d: 'M 22 78 L 22 22 L 82 78 Z', color: 'ink' },
      { d: 'M 22 66 L 34 66 L 34 78', color: 'orange' },
      { d: 'M 36 52 Q 48 56 50 78', color: 'teal' }
    ]
  }
};

// Parametric Stickman Rig (0..100 coordinate space) with named educational poses
export const STICKMAN_POSES = {
  idle: {
    head: [50, 22, 11],
    eyes: 'M 46 20 L 46 22 M 54 20 L 54 22',
    mouth: 'M 46 27 Q 50 30 54 27',
    spine: 'M 50 33 L 50 62',
    arms: 'M 50 40 L 34 52 L 30 62 M 50 40 L 66 52 L 70 62',
    legs: 'M 50 62 L 38 88 M 50 62 L 62 88'
  },
  explain_left: {
    head: [54, 22, 11],
    eyes: 'M 49 20 L 49 22 M 57 20 L 57 22',
    mouth: 'M 49 27 Q 53 31 57 27',
    spine: 'M 54 33 L 52 62',
    arms: 'M 53 40 L 30 34 L 18 28 M 53 40 L 68 54 L 64 64',
    legs: 'M 52 62 L 40 88 M 52 62 L 64 88'
  },
  point_right: {
    head: [46, 22, 11],
    eyes: 'M 43 20 L 43 22 M 51 20 L 51 22',
    mouth: 'M 43 27 Q 47 31 51 27',
    spine: 'M 46 33 L 48 62',
    arms: 'M 47 40 L 70 34 L 84 28 M 47 40 L 32 54 L 36 64',
    legs: 'M 48 62 L 36 88 M 48 62 L 60 88'
  },
  think: {
    head: [50, 22, 11],
    eyes: 'M 46 19 L 48 21 M 53 19 L 55 21',
    mouth: 'M 46 28 L 54 28',
    spine: 'M 50 33 L 48 62',
    arms: 'M 49 40 L 36 48 L 44 30 M 49 40 L 66 52 L 62 62',
    legs: 'M 48 62 L 38 88 M 48 62 L 60 88',
    extra: [{ d: 'M 68 14 m -2 0 a 2 2 0 1 0 4 0 a 2 2 0 1 0 -4 0 M 76 10 m -3.5 0 a 3.5 3.5 0 1 0 7 0 a 3.5 3.5 0 1 0 -7 0', color: 'teal' }]
  },
  eureka: {
    head: [50, 24, 11],
    eyes: 'M 46 21 L 46 23 M 54 21 L 54 23',
    mouth: 'M 46 28 Q 50 33 54 28',
    spine: 'M 50 35 L 50 63',
    arms: 'M 50 42 L 30 28 L 24 16 M 50 42 L 70 28 L 76 16',
    legs: 'M 50 63 L 36 88 M 50 63 L 64 88',
    extra: [{ d: 'M 50 4 L 50 10 M 36 8 L 40 13 M 64 8 L 60 13', color: 'orange' }]
  },
  confused: {
    head: [50, 23, 11],
    eyes: 'M 45 21 L 48 22 M 52 22 L 55 21',
    mouth: 'M 46 29 Q 50 26 54 29',
    spine: 'M 50 34 L 52 63',
    arms: 'M 51 41 L 34 38 L 38 22 M 51 41 L 68 50 L 72 60',
    legs: 'M 52 63 L 40 88 M 52 63 L 64 88',
    extra: [{ d: 'M 68 12 Q 74 8 74 14 Q 74 18 69 20 L 69 23', color: 'orange' }]
  },
  celebrate: {
    head: [50, 22, 11],
    eyes: 'M 45 20 Q 47 18 49 20 M 51 20 Q 53 18 55 20',
    mouth: 'M 45 26 Q 50 33 55 26',
    spine: 'M 50 33 L 50 62',
    arms: 'M 50 40 L 28 24 L 22 14 M 50 40 L 72 24 L 78 14',
    legs: 'M 50 62 L 34 88 M 50 62 L 66 88',
    extra: [{ d: 'M 20 8 L 24 12 M 80 8 L 76 12 M 50 4 L 50 9', color: 'teal' }]
  }
};
