// 把畫好的圖交給使用者：手機直接叫出分享選單，電腦則下載。
export async function sharePicture(canvas, title) {
  const name = `${title.replace(/[\\/:*?"<>|]/g, '_')}.png`;
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
  const file = new File([blob], name, { type: 'image/png' });
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
    await navigator.share({ files: [file] }).catch((e) => { if (e.name !== 'AbortError') throw e; });
    return;
  }
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}
