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
      { d: 'M 56 42 m -2.5 0 a 2.5 2.5 0 1 0 5 0 a 2.5 2.5 0 1 0 -5 0', color: 'orange' }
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
      { d: 'M 38 14 L 38 28 M 50 14 L 50 28 M 62 14 L 62 28 M 38 72 L 38 86 M 50 72 L 50 86 M 62 72 L 62 86', color: 'ink' },
      { d: 'M 14 38 L 28 38 M 14 50 L 28 50 M 14 62 L 28 62 M 72 38 L 86 38 M 72 50 L 86 50 M 72 62 L 86 62', color: 'ink' }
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
  },
  microscope: {
    label: 'مجهر وفحص',
    paths: [
      { d: 'M 36 20 L 52 14 L 62 42 L 46 48 Z', fill: 'teal', color: 'ink' },
      { d: 'M 54 38 C 72 44 74 68 58 78 L 26 78 L 76 78', color: 'ink' },
      { d: 'M 30 62 L 56 62', color: 'orange' }
    ]
  },
  magnifying_glass: {
    label: 'تحليل وبحث',
    paths: [
      { d: 'M 42 42 m -22 0 a 22 22 0 1 0 44 0 a 22 22 0 1 0 -44 0', color: 'teal' },
      { d: 'M 58 58 L 84 84', color: 'orange' },
      { d: 'M 34 36 Q 40 28 50 30', color: 'ink' }
    ]
  },
  thermometer: {
    label: 'حرارة وطاقة',
    paths: [
      { d: 'M 44 16 L 56 16 L 56 64 A 14 14 0 1 1 44 64 Z', color: 'ink' },
      { d: 'M 50 74 m -7 0 a 7 7 0 1 0 14 0 a 7 7 0 1 0 -14 0', fill: 'orange', color: 'orange' },
      { d: 'M 50 36 L 50 70', color: 'orange' }
    ]
  },
  water_drop: {
    label: 'الماء والسوائل',
    paths: [
      { d: 'M 50 14 C 66 38 76 52 76 66 A 26 26 0 1 1 24 66 C 24 52 34 38 50 14 Z', fill: 'teal', color: 'ink' },
      { d: 'M 38 62 Q 40 72 48 76', color: 'ink' }
    ]
  },
  leaf_plant: {
    label: 'بيئة ونبات',
    paths: [
      { d: 'M 22 78 C 22 40 50 20 82 20 C 82 54 62 78 22 78 Z', fill: 'teal', color: 'ink' },
      { d: 'M 18 82 L 68 32', color: 'ink' }
    ]
  },
  solar_panel: {
    label: 'طاقة متجددة',
    paths: [
      { d: 'M 22 36 L 78 36 L 88 74 L 12 74 Z', fill: 'teal', color: 'ink' },
      { d: 'M 50 36 L 50 74 M 18 55 L 82 55', color: 'ink' },
      { d: 'M 24 18 m -8 0 a 8 8 0 1 0 16 0 a 8 8 0 1 0 -16 0', fill: 'yellow', color: 'orange' }
    ]
  },
  battery_power: {
    label: 'طاقة وشحن',
    paths: [
      { d: 'M 20 32 L 76 32 L 76 68 L 20 68 Z', color: 'ink' },
      { d: 'M 76 42 L 84 42 L 84 58 L 76 58 Z', fill: 'ink', color: 'ink' },
      { d: 'M 48 38 L 40 50 L 50 50 L 44 62', color: 'orange' }
    ]
  },
  cloud_data: {
    label: 'سحابة وشبكة',
    paths: [
      { d: 'M 28 68 L 74 68 A 14 14 0 0 0 74 42 A 20 20 0 0 0 36 36 A 14 14 0 0 0 28 68 Z', fill: 'teal', color: 'ink' },
      { d: 'M 50 68 L 50 86 M 34 86 L 66 86', color: 'orange' }
    ]
  },
  robot_bot: {
    label: 'روبوت وذكاء اصطناعي',
    paths: [
      { d: 'M 26 30 L 74 30 L 74 74 L 26 74 Z', fill: 'teal', color: 'ink' },
      { d: 'M 50 16 L 50 30 M 50 12 m -4 0 a 4 4 0 1 0 8 0 a 4 4 0 1 0 -8 0', color: 'orange' },
      { d: 'M 38 46 m -4 0 a 4 4 0 1 0 8 0 a 4 4 0 1 0 -8 0 M 62 46 m -4 0 a 4 4 0 1 0 8 0 a 4 4 0 1 0 -8 0', color: 'ink' },
      { d: 'M 38 62 L 62 62', color: 'ink' }
    ]
  },
  car_sensor: {
    label: 'مركبة ومستشعرات',
    paths: [
      { d: 'M 16 58 L 24 38 L 72 38 L 84 58 L 84 72 L 16 72 Z', fill: 'teal', color: 'ink' },
      { d: 'M 30 74 m -7 0 a 7 7 0 1 0 14 0 a 7 7 0 1 0 -14 0 M 70 74 m -7 0 a 7 7 0 1 0 14 0 a 7 7 0 1 0 -14 0', fill: 'orange', color: 'ink' },
      { d: 'M 50 24 A 14 14 0 0 1 64 24 M 44 18 A 22 22 0 0 1 70 18', color: 'orange' }
    ]
  },
  brain_ai: {
    label: 'تفكير وذكاء',
    paths: [
      { d: 'M 50 22 C 30 22 20 36 22 54 C 24 68 34 76 50 76 C 66 76 76 68 78 54 C 80 36 70 22 50 22 Z', fill: 'purple', color: 'ink' },
      { d: 'M 50 24 L 50 74 M 34 42 Q 42 50 34 58 M 66 42 Q 58 50 66 58', color: 'ink' }
    ]
  },
  shield_lock: {
    label: 'حماية وأمان',
    paths: [
      { d: 'M 50 14 L 80 26 L 80 52 C 80 70 66 82 50 88 C 34 82 20 70 20 52 L 20 26 Z', fill: 'teal', color: 'ink' },
      { d: 'M 38 52 L 46 60 L 64 42', color: 'orange' }
    ]
  },
  flask_lab: {
    label: 'معمل وتجربة',
    paths: [
      { d: 'M 40 16 L 60 16 M 44 16 L 44 46 L 26 80 L 74 80 L 56 46 L 56 16', color: 'ink' },
      { d: 'M 32 66 L 68 66 L 72 78 L 28 78 Z', fill: 'purple', color: 'purple' }
    ]
  },
  pendulum: {
    label: 'حركة وتذبذب',
    paths: [
      { d: 'M 22 18 L 78 18', color: 'ink' },
      { d: 'M 50 18 L 68 68', color: 'ink' },
      { d: 'M 70 72 m -10 0 a 10 10 0 1 0 20 0 a 10 10 0 1 0 -20 0', fill: 'orange', color: 'ink' },
      { d: 'M 32 68 Q 50 82 68 68', color: 'teal' }
    ]
  },
  wave_signal: {
    label: 'موجات وإشارات',
    paths: [
      { d: 'M 10 50 Q 25 20 40 50 T 70 50 T 90 50', color: 'teal' },
      { d: 'M 10 50 L 90 50', color: 'ink' }
    ]
  },
  checklist_board: {
    label: 'خطوات وقائمة',
    paths: [
      { d: 'M 24 18 L 76 18 L 76 84 L 24 84 Z', color: 'ink' },
      { d: 'M 34 38 L 40 44 L 50 32 M 56 38 L 68 38 M 34 58 L 40 64 L 50 52 M 56 58 L 68 58', color: 'teal' }
    ]
  }
};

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
  },
  walk: {
    head: [54, 21, 11],
    eyes: 'M 51 19 L 51 21 M 58 19 L 58 21',
    mouth: 'M 51 26 Q 55 29 59 26',
    spine: 'M 52 32 L 48 62',
    arms: 'M 51 40 L 36 52 L 28 46 M 51 40 L 66 50 L 74 42',
    legs: 'M 48 62 L 34 86 M 48 62 L 64 86'
  },
  write_board: {
    head: [46, 22, 11],
    eyes: 'M 48 20 L 48 22 M 54 20 L 54 22',
    mouth: 'M 46 27 Q 50 29 53 27',
    spine: 'M 46 33 L 46 62',
    arms: 'M 46 40 L 66 36 L 80 28 M 46 40 L 34 54 L 38 64',
    legs: 'M 46 62 L 36 88 M 46 62 L 56 88'
  },
  present: {
    head: [50, 22, 11],
    eyes: 'M 46 20 L 46 22 M 54 20 L 54 22',
    mouth: 'M 46 27 Q 50 31 54 27',
    spine: 'M 50 33 L 50 62',
    arms: 'M 50 40 L 28 40 L 20 30 M 50 40 L 72 40 L 80 30',
    legs: 'M 50 62 L 40 88 M 50 62 L 60 88'
  },
  question: {
    head: [50, 22, 11],
    eyes: 'M 46 19 L 46 22 M 54 19 L 54 22',
    mouth: 'M 48 28 m -2 0 a 2 2 0 1 0 4 0 a 2 2 0 1 0 -4 0',
    spine: 'M 50 33 L 50 62',
    arms: 'M 50 40 L 32 34 L 26 22 M 50 40 L 66 52 L 60 62',
    legs: 'M 50 62 L 40 88 M 50 62 L 60 88',
    extra: [{ d: 'M 20 12 Q 26 8 26 14 Q 26 17 22 19 L 22 21', color: 'orange' }]
  },
  shocked: {
    head: [50, 20, 11],
    eyes: 'M 46 18 m -1.5 0 a 1.5 1.5 0 1 0 3 0 a 1.5 1.5 0 1 0 -3 0 M 54 18 m -1.5 0 a 1.5 1.5 0 1 0 3 0 a 1.5 1.5 0 1 0 -3 0',
    mouth: 'M 50 26 m -3 0 a 3 3 0 1 0 6 0 a 3 3 0 1 0 -6 0',
    spine: 'M 50 31 L 50 61',
    arms: 'M 50 38 L 32 32 L 36 18 M 50 38 L 68 32 L 64 18',
    legs: 'M 50 61 L 36 88 M 50 61 L 64 88'
  },
  read_book: {
    head: [50, 24, 11],
    eyes: 'M 46 23 L 48 25 M 52 25 L 54 23',
    mouth: 'M 47 29 L 53 29',
    spine: 'M 50 35 L 50 64',
    arms: 'M 50 42 L 38 52 L 48 54 M 50 42 L 62 52 L 52 54',
    legs: 'M 50 64 L 40 88 M 50 64 L 60 88',
    extra: [{ d: 'M 38 48 L 50 52 L 62 48 L 62 58 L 50 60 L 38 58 Z', color: 'teal' }]
  },
  wave: {
    head: [50, 22, 11],
    eyes: 'M 46 20 Q 47 18 48 20 M 52 20 Q 53 18 54 20',
    mouth: 'M 46 27 Q 50 31 54 27',
    spine: 'M 50 33 L 50 62',
    arms: 'M 50 40 L 28 28 L 22 14 M 50 40 L 66 54 L 68 64',
    legs: 'M 50 62 L 40 88 M 50 62 L 60 88'
  },
  compare: {
    head: [50, 22, 11],
    eyes: 'M 46 20 L 46 22 M 54 20 L 54 22',
    mouth: 'M 46 28 L 54 28',
    spine: 'M 50 33 L 50 62',
    arms: 'M 50 40 L 26 36 L 18 36 M 50 40 L 74 44 L 82 44',
    legs: 'M 50 62 L 38 88 M 50 62 L 62 88'
  },
  focus_alert: {
    head: [50, 22, 11],
    eyes: 'M 46 20 L 46 22 M 54 20 L 54 22',
    mouth: 'M 46 28 Q 50 26 54 28',
    spine: 'M 50 33 L 50 62',
    arms: 'M 50 40 L 30 32 L 22 22 M 50 40 L 68 48 L 64 58',
    legs: 'M 50 62 L 38 88 M 50 62 L 62 88',
    extra: [{ d: 'M 72 16 L 72 26 M 72 30 m -1.5 0 a 1.5 1.5 0 1 0 3 0 a 1.5 1.5 0 1 0 -3 0', color: 'orange' }]
  }
};

export function resolveDoodle(name) {
  const keys = Object.keys(DOODLES);
  const raw = String(name || '').toLowerCase().trim();
  if (DOODLES[raw]) return { key: raw, def: DOODLES[raw] };
  const fuzzy = keys.find(k => k.includes(raw) || raw.includes(k.split('_')[0]));
  if (fuzzy) return { key: fuzzy, def: DOODLES[fuzzy] };
  let h = 0;
  for (let i = 0; i < raw.length; i++) h = (h * 31 + raw.charCodeAt(i)) >>> 0;
  const fallbackKey = keys[h % keys.length];
  return { key: fallbackKey, def: DOODLES[fallbackKey] };
}

export function resolveStickmanPose(pose) {
  const keys = Object.keys(STICKMAN_POSES);
  const raw = String(pose || '').toLowerCase().trim();
  if (STICKMAN_POSES[raw]) return { key: raw, rig: STICKMAN_POSES[raw] };
  const fuzzy = keys.find(k => k.includes(raw) || raw.includes(k.split('_')[0]));
  if (fuzzy) return { key: fuzzy, rig: STICKMAN_POSES[fuzzy] };
  return { key: 'explain_left', rig: STICKMAN_POSES.explain_left };
}
