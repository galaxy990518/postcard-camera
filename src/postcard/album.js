// 暫時的替身，由「背景」分頁換成真的。介面見 docs/分工/第四輪.md
export function createAlbum() { return { async add() {}, count: () => 0, setTheme() {}, setMode() {}, dispose() {} } }
