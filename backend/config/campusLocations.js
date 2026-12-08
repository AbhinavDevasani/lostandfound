// Campus zones with deterministic relative coordinates (in meters on a 1000x1000 campus grid)
// Used by the Matching Agent and Recovery Coordination Agent for deterministic location proximity and handover routing.

export const CAMPUS_LOCATIONS = [
  { name: 'Central Library', zone: 'Academic Core', x: 500, y: 500, handoverHub: 'Central Library Front Desk' },
  { name: 'Library 2nd Floor', zone: 'Academic Core', x: 510, y: 505, handoverHub: 'Central Library Front Desk' },
  { name: 'Library Reading Room', zone: 'Academic Core', x: 495, y: 510, handoverHub: 'Central Library Front Desk' },
  { name: 'Student Union Cafeteria', zone: 'Student Hub', x: 620, y: 420, handoverHub: 'Campus Security Office (Student Union Ground Floor)' },
  { name: 'Main Auditorium', zone: 'Student Hub', x: 650, y: 450, handoverHub: 'Campus Security Office (Student Union Ground Floor)' },
  { name: 'Computer Science Block', zone: 'Engineering Wing', x: 300, y: 350, handoverHub: 'Engineering Block Reception Desk' },
  { name: 'CS Lab 302', zone: 'Engineering Wing', x: 310, y: 340, handoverHub: 'Engineering Block Reception Desk' },
  { name: 'Engineering Lecture Hall', zone: 'Engineering Wing', x: 340, y: 380, handoverHub: 'Engineering Block Reception Desk' },
  { name: 'Sports Complex & Gym', zone: 'Recreation Zone', x: 820, y: 700, handoverHub: 'Sports Complex Security Desk' },
  { name: 'Main Bus Stop & Parking', zone: 'North Gate', x: 200, y: 800, handoverHub: 'North Gate Campus Security Office' },
  { name: 'Science & Chemistry Building', zone: 'Science Quad', x: 450, y: 280, handoverHub: 'Central Campus Security Office' },
  { name: 'Campus Security Office', zone: 'Administration', x: 550, y: 520, handoverHub: 'Campus Security Office' },
];

export function findClosestCampusZone(locationText = '') {
  const normalized = locationText.toLowerCase().trim();
  if (!normalized) return null;

  // Exact or substring match first
  for (const loc of CAMPUS_LOCATIONS) {
    if (normalized.includes(loc.name.toLowerCase()) || loc.name.toLowerCase().includes(normalized)) {
      return loc;
    }
  }

  // Keyword matching
  const keywordMap = [
    { keywords: ['library', 'study', 'reading room', 'books'], target: 'Central Library' },
    { keywords: ['cafe', 'cafeteria', 'canteen', 'food', 'union', 'dining'], target: 'Student Union Cafeteria' },
    { keywords: ['auditorium', 'hall', 'stage', 'seminar'], target: 'Main Auditorium' },
    { keywords: ['cs', 'computer', 'lab', 'coding', 'engineering', 'it'], target: 'Computer Science Block' },
    { keywords: ['gym', 'sports', 'field', 'court', 'stadium'], target: 'Sports Complex & Gym' },
    { keywords: ['bus', 'parking', 'gate', 'shuttle', 'lot'], target: 'Main Bus Stop & Parking' },
    { keywords: ['science', 'chem', 'bio', 'physics'], target: 'Science & Chemistry Building' },
    { keywords: ['security', 'admin', 'office'], target: 'Campus Security Office' },
  ];

  for (const entry of keywordMap) {
    if (entry.keywords.some((kw) => normalized.includes(kw))) {
      return CAMPUS_LOCATIONS.find((l) => l.name === entry.target) || null;
    }
  }

  return null;
}

export function calculateLocationProximityScore(locA = '', locB = '') {
  const a = locA.toLowerCase().trim();
  const b = locB.toLowerCase().trim();
  if (!a || !b) return 40;
  if (a === b) return 100;

  const zoneA = findClosestCampusZone(a);
  const zoneB = findClosestCampusZone(b);

  if (zoneA && zoneB) {
    if (zoneA.name === zoneB.name) return 96;
    const dist = Math.hypot(zoneA.x - zoneB.x, zoneA.y - zoneB.y);
    // Max campus diagonal ~1000
    const score = Math.max(15, Math.round(100 - (dist / 750) * 85));
    if (zoneA.zone === zoneB.zone) {
      return Math.min(100, Math.max(score, 78));
    }
    return score;
  }

  // Token overlap fallback
  const tokensA = new Set(a.split(/\W+/).filter((t) => t.length > 2));
  const tokensB = new Set(b.split(/\W+/).filter((t) => t.length > 2));
  if (tokensA.size === 0 || tokensB.size === 0) return 35;

  let overlap = 0;
  for (const t of tokensA) {
    if (tokensB.has(t)) overlap++;
  }
  const ratio = overlap / Math.max(tokensA.size, tokensB.size);
  return Math.round(25 + ratio * 75);
}

export function suggestSafeHandoverLocation(lostLoc = '', foundLoc = '') {
  const foundZone = findClosestCampusZone(foundLoc);
  if (foundZone) return foundZone.handoverHub;
  const lostZone = findClosestCampusZone(lostLoc);
  if (lostZone) return lostZone.handoverHub;
  return 'Main Campus Security & Lost-and-Found Office (Building A, Room 101)';
}
