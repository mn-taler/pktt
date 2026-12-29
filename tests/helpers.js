export function makeAppointment(overrides = {}) {
  return {
    start: '07:20',
    end: '08:00',
    title: 'Essenszeit',
    person: 'Guten Appetit!',
    room: '',
    location: '',
    note: '',
    highlighted: false,
    custom: false,
    ...overrides,
  };
}

export function makeDay(overrides = {}) {
  return {
    date: '2026-12-23',
    weekday: 'Mittwoch',
    appointments: [makeAppointment()],
    custom: false,
    ...overrides,
  };
}
