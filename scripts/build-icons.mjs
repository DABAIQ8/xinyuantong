import { statSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'

const assets = resolve(dirname(fileURLToPath(import.meta.url)), '..', 'assets')
const source = join(assets, 'app-icon-source.png')

// 源图为主人提供的方形校徽图。统一放在白底上，避免 JPG/透明通道造成黑边。
const baseBuffer = await sharp(source)
  .resize(1024, 1024, { fit: 'contain', background: '#ffffff' })
  .flatten({ background: '#ffffff' })
  .png()
  .toBuffer()

// 普通应用图标与网页 favicon：保留完整校徽。
await sharp(baseBuffer).toFile(join(assets, 'icon.png'))
await sharp(baseBuffer).resize(64, 64).png().toFile(join(assets, 'favicon.png'))

// 启动图：透明画布中放置完整校徽， Expo 以白色背景展示。
const splashLogo = await sharp(baseBuffer).resize(768, 768).png().toBuffer()
await sharp({
  create: { width: 1024, height: 1024, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } },
})
  .composite([{ input: splashLogo, left: 128, top: 128 }])
  .png()
  .toFile(join(assets, 'splash-icon.png'))

// 安卓自适应图标：系统会按圆形/圆角方形裁切，校徽缩小到中央安全区，
// 不用模糊放大背景，避免外圈校名和英文被裁掉。
const adaptiveLogoSize = 700
const adaptiveLogo = await sharp(baseBuffer).resize(adaptiveLogoSize, adaptiveLogoSize).png().toBuffer()
await sharp({
  create: { width: 1024, height: 1024, channels: 4, background: '#ffffff' },
})
  .composite([
    {
      input: adaptiveLogo,
      left: Math.round((1024 - adaptiveLogoSize) / 2),
      top: Math.round((1024 - adaptiveLogoSize) / 2),
    },
  ])
  .png()
  .toFile(join(assets, 'android-icon-foreground.png'))

// 安卓单色（主题）图标也从当前校徽生成，不再保留上游“建筑 + 闪电 + 水波”。
// 深色图案转换为白色不透明区域，白色背景透明，灰度过渡保留抗锯齿。
const monoSize = 700
const { data, info } = await sharp(baseBuffer)
  .resize(monoSize, monoSize)
  .removeAlpha()
  .raw()
  .toBuffer({ resolveWithObject: true })
const monoPixels = Buffer.alloc(monoSize * monoSize * 4)
for (let i = 0; i < monoSize * monoSize; i++) {
  const r = data[i * info.channels]
  const g = data[i * info.channels + 1]
  const b = data[i * info.channels + 2]
  const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b
  const alpha = Math.max(0, Math.min(255, Math.round((242 - luminance) * 1.35)))
  monoPixels[i * 4] = 255
  monoPixels[i * 4 + 1] = 255
  monoPixels[i * 4 + 2] = 255
  monoPixels[i * 4 + 3] = alpha
}
const monoLogo = await sharp(monoPixels, {
  raw: { width: monoSize, height: monoSize, channels: 4 },
})
  .png()
  .toBuffer()
await sharp({
  create: { width: 1024, height: 1024, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } },
})
  .composite([
    {
      input: monoLogo,
      left: Math.round((1024 - monoSize) / 2),
      top: Math.round((1024 - monoSize) / 2),
    },
  ])
  .png()
  .toFile(join(assets, 'android-icon-monochrome.png'))

for (const name of [
  'icon.png',
  'favicon.png',
  'splash-icon.png',
  'android-icon-foreground.png',
  'android-icon-monochrome.png',
]) {
  const fileInfo = statSync(join(assets, name))
  console.log(`${name.padEnd(30)} ${(fileInfo.size / 1024).toFixed(0)} KB`)
}
