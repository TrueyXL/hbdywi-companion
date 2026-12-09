/* Companion settings. The author edits this file (no reader data lives here).
 *
 * Accounts + cross-device sync: create a Supabase project, run supabase/schema.sql,
 * then paste the project URL and anon key below. Leave them empty to run in
 * "this device only" mode (entries stay in the browser's local storage).
 */
window.HB_CONFIG = {
  // Shared login (same email + password as leaders.imanigreen.com): the Imani Green mail script.
  accountApi: 'https://script.google.com/macros/s/AKfycbyKTVrl9mZz0Q4aVdZZynKaok6oX31zFuGtHAiOkb7nzu_hgPlsljbuCs31DHTmAXLd/exec',

  supabaseUrl: '',
  supabaseAnonKey: '',

  // Volume theme. Future volumes reuse the app with their own content.js + theme.
  theme: {
    brand: '#66061e',      // burgundy
    brandDeep: '#3d0312',
    accent: '#b2050a',     // red
    gold: '#f4b618',
    paper: '#fcf4e8',      // light writing surface
    ink: '#2a1015',
    cover: 'img/cover.jpg'
  },

  bookUrl: 'https://www.amazon.com/dp/B0HSSKL9TJ',
  prayerWordGuide: 2000,   // suggested maximum, never enforced
  maxMovesPerDay: 5
};
