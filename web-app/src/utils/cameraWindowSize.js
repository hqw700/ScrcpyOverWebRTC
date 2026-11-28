// 为右侧镜头控制台预留宽度，初次打开时就给横向预览分配空间。
export function cameraWindowSize() {
  const w = Math.round(Math.min(1360, window.innerWidth * 0.86))
  const h = Math.min(window.innerHeight - 80, Math.max(480, Math.round((w - 250) * 9 / 16) + 40))
  return { w, h }
}
