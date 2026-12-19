// The lock screen's wallpaper: Apple's iPhone 17 default in Black (soft grey petals on a pale
// ground), so the phone reads as an iPhone at a glance (David, 2026-12-09: "a more generic
// iPhone wallpaper so that people recognize it", "something less loud", then "I like the black
// variant. Let's just use that"). He OK'd it in the repo. It's pale where the clock sits, so the
// clock takes a deep ink tinted from it (as iOS tints its clock) and the status bar turns dark.
export const WALLPAPER = {
  source: require('../../assets/wallpaper.jpg'),
  ink: 'rgba(26,29,34,0.88)',
  statusBar: 'dark',
}
