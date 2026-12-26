// Génère une version WebP de chaque photo JPG de src/assets/images (à côté de l'original).
// Usage : npm run images  (à relancer après l'ajout ou le remplacement d'une photo).
// Les JPG restent la source ; le site n'affiche que les WebP (le logo JPG sert à og:image).
import { readdir, stat } from 'node:fs/promises'
import { join, parse } from 'node:path'
import sharp from 'sharp'

const IMAGES_DIR = new URL('../src/assets/images/', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')
const QUALITY = 80

const files = (await readdir(IMAGES_DIR)).filter(file => /\.jpe?g$/i.test(file))

for (const file of files) {
    const input = join(IMAGES_DIR, file)
    const output = join(IMAGES_DIR, `${parse(file).name}.webp`)
    const { width, height } = await sharp(input).metadata()
    await sharp(input).webp({ quality: QUALITY }).toFile(output)
    const before = (await stat(input)).size
    const after = (await stat(output)).size
    console.log(`${file} (${width}×${height}) : ${Math.round(before / 1024)} Ko → ${Math.round(after / 1024)} Ko`)
}
