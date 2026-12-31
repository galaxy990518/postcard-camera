// 四套主題的顏色。由「總管」分頁維護，其他分頁只讀；要加欄位請在回報裡提。
export const THEMES = {
  island: { name: '桃紅海島', ref: 'A_桃紅海島.png', body: '#f0127f', cap: '#f6ead8', metal: '#d9dade', strap: ['#f0127f', '#ffffff'], charm: 'lemon', button: '#ffe714', buttonText: '#1a1a1a', swatch: '#f0127f' },
  sunset: { name: '檸檬晚霞', ref: 'B_檸檬晚霞.png', body: '#ffd60a', cap: '#ffffff', metal: '#dcdce2', strap: ['#1238c8', '#ffd60a'], charm: 'star', button: '#0b34d0', buttonText: '#ffffff', swatch: '#ffd60a' },
  orchard: { name: '鈷藍果園', ref: 'C_鈷藍果園.png', body: '#0a2bdc', cap: '#f6e9df', metal: '#e0a92e', strap: ['#0a2bdc', '#ffffff'], charm: 'orange', button: '#ff0f78', buttonText: '#ffffff', swatch: '#0a2bdc' },
  y2k: { name: '千禧泡泡', ref: '', body: '#c9a2ff', cap: '#f3f5ff', metal: '#e9edf7', strap: ['#ff3fb4', '#7fe6ff'], charm: 'butterfly', button: '#ff2fa8', buttonText: '#ffffff', swatch: '#b487ff' },
}
export const THEME_IDS = Object.keys(THEMES)
export const DEFAULT_THEME = 'y2k'
