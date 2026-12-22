export const preferenceDefaults = Object.freeze({
  language: 'vi', appearance: 'system', messages: true, matches: true, bookings: true, showOnline: true,
});

export function readPreferences(data = {}) {
  return Object.fromEntries(Object.entries(preferenceDefaults).map(([key, fallback]) => {
    const value = data[key];
    const valid = key === 'language' ? ['vi', 'en'].includes(value)
      : key === 'appearance' ? ['light', 'dark', 'system'].includes(value) : typeof value === 'boolean';
    return [key, valid ? value : fallback];
  }));
}

export const notificationTypes = {
  receive_message: { key: 'messages', path: '/messages' },
  match_created: { key: 'matches', path: '/matcher' },
  booking_updated: { key: 'bookings', path: '/bookings' },
};

export function notificationFor(event, data, preferences, userId) {
  const type = notificationTypes[event];
  if (!type || !preferences[type.key] || data.senderId === userId || data.actorId === userId) return null;
  return type;
}
