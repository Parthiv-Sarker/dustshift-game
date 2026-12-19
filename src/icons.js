const lines = {
  sound: 'M11 4 5.5 9H2v6h3.5l5.5 5z M15 8q4 4 0 8 M18 4q8 8 0 16',
  mute: 'M11 4 5.5 9H2v6h3.5l5.5 5z M16 9l6 6m0-6-6 6',
  screen: 'M9 3H3v6m12-6h6v6M3 15v6h6m6 0h6v-6',
  play: 'M5 3 21 12 5 21Z',
  box: 'M12 2 2 7v10l10 5 10-5V7ZM2 7l10 5 10-5M12 12v10M7 4.5l10 5',
  users:
    'M15 21v-2a5 5 0 0 0-5-5H7a5 5 0 0 0-5 5v2M12.5 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM16 3.3a4 4 0 0 1 0 7.4M17 14.5a5 5 0 0 1 5 5V21',
  book: 'M12 6q-4-4-10-2v15q5-2 10 2 5-4 10-2V4q-6-2-10 2v15',
  settings:
    'M10 2h4l.65 2.3 2.1 1.1 2.35-.56 2.1 3.5L19.5 10v3.6l1.7 1.7-2.1 3.6-2.5-.5-2 1.1L14 22h-4l-.7-2.5-2-1.1-2.5.5-2-3.6 1.7-1.7V10L2.8 8.3l2-3.5 2.5.6 2-1.1z M15.6 12a3.6 3.6 0 1 1-7.2 0 3.6 3.6 0 0 1 7.2 0Z',
  pin: 'M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0 M15 10a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z',
  menu: 'M4 7h16M4 12h16M4 17h16',
  map: 'M2 5l7-3 6 3 7-3v17l-7 3-6-3-7 3zM9 2v17M15 5v17',
  cash: 'M12 2 3 7v10l9 5 9-5V7zM15 9h-5l-2 3 2 3h5',
  wrench: 'M14 6l4 4 4-4a6.5 6.5 0 0 1-8 8l-7 7q-4 1-4-4l7-7a6.5 6.5 0 0 1 8-8Z',
  hammer: 'M3 21l-1-2 10-11 3 3-10 11z M8 4q6-4 10 0l4 4-4 5z',
  wind: 'M3 8h10a3 3 0 1 0-3-3M2 12h17a3 3 0 1 0-3-3M4 16h9a3 3 0 1 1-3 3',
  scan: 'M3 9V3h6M15 3h6v6M21 15v6h-6M9 21H3v-6M7 12h10M12 7v10',
  car: 'M3 17V9L6 4h12l3 5v8H3ZM3 9h18M6 13h2m8 0h2M5 17v3m14-3v3',
  jump: 'M5 12l7-7 7 7M12 5v15',
  close: 'M5 5l14 14M5 19 19 5',
  check: 'M4 12l5 5L20 6',
  drop: 'M12 2C10 6 5 11 5 15a7 7 0 1 0 14 0c0-4-5-9-7-13Z',
  home: 'M3 10l9-8 9 8v12h-6v-8H9v8H3z',
  spark: 'M12 2l2.8 7.2L22 12l-7.2 2.8L12 22l-2.8-7.2L2 12l7.2-2.8Z',
}
export const icon = (id) =>
  '<svg aria-hidden="true" viewBox="0 0 24 24" fill="' +
  (id === 'play' ? 'currentColor' : 'none') +
  '" stroke="currentColor" stroke-linejoin="round" stroke-linecap="round" stroke-width="1.8"><path d="' +
  lines[id] +
  '"/></svg>'
export function setIcons() {
  document
    .querySelectorAll('[data-icon]')
    .forEach((e) => e.insertAdjacentHTML('afterbegin', icon(e.dataset.icon)))
}
