/**
 * Week or month, shared by the calendar page and the switch in the top bar.
 * `shown` is only true while the page has something to switch between.
 */
export const calendarView = $state<{ view: 'week' | 'month'; shown: boolean }>({ view: 'week', shown: false })
