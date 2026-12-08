export const CATEGORIES = [
  { value: 'wallet', label: 'Wallet & Purse' },
  { value: 'electronics', label: 'Electronics & Devices' },
  { value: 'id_card', label: 'ID Cards & Badges' },
  { value: 'books', label: 'Books & Manuals' },
  { value: 'bag', label: 'Bags & Backpacks' },
  { value: 'keys', label: 'Keys & Keychains' },
  { value: 'personal_accessory', label: 'Personal Accessories' },
  { value: 'other', label: 'Other Items' },
];

export const CAMPUS_LOCATION_SUGGESTIONS = [
  'Central Library',
  'Library 2nd Floor',
  'Student Union Cafeteria',
  'Main Auditorium',
  'Computer Science Block',
  'CS Lab 302',
  'Engineering Lecture Hall',
  'Science & Chemistry Building',
  'Sports Complex & Gym',
  'Main Bus Stop & Parking',
  'Campus Security Office',
];

export function formatCategoryLabel(value) {
  return CATEGORIES.find((c) => c.value === value)?.label || value || 'Other';
}

export function formatDateTime(dateStr) {
  if (!dateStr) return 'N/A';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return 'N/A';
  return d.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function getScoreColor(score) {
  if (score >= 80) return 'text-[#16A34A]';
  if (score >= 60) return 'text-[#FF6500]';
  return 'text-[#DC2626]';
}
