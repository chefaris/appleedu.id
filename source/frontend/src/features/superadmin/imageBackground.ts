/**
 * Removes a flat/solid background color from an uploaded logo image, so logos
 * exported with a white (or any other solid) background automatically become
 * transparent when placed on the invoice/kuitansi template.
 *
 * The background color is sampled from the image corners, then every pixel
 * close enough to that color is made transparent (with a soft-edge fade for
 * anti-aliasing). SVG files are already vector/transparent and are returned
 * as-is.
 */
export function stripLogoBackground(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    if (file.type === 'image/svg+xml') {
      const reader = new FileReader()
      reader.onerror = () => reject(reader.error)
      reader.onload = () => resolve(reader.result as string)
      reader.readAsDataURL(file)
      return
    }

    const reader = new FileReader()
    reader.onerror = () => reject(reader.error)
    reader.onload = () => {
      const dataUrl = reader.result as string
      const img = new Image()
      img.onerror = () => resolve(dataUrl)
      img.onload = () => {
        try {
          const canvas = document.createElement('canvas')
          const width = img.naturalWidth
          const height = img.naturalHeight
          canvas.width = width
          canvas.height = height
          const ctx = canvas.getContext('2d')
          if (!ctx || width === 0 || height === 0) {
            resolve(dataUrl)
            return
          }

          ctx.drawImage(img, 0, 0)
          const imageData = ctx.getImageData(0, 0, width, height)
          const { data } = imageData

          // Average the four corner pixels to guess the background color.
          const corners: Array<[number, number]> = [
            [0, 0],
            [width - 1, 0],
            [0, height - 1],
            [width - 1, height - 1],
          ]
          let bgR = 0, bgG = 0, bgB = 0
          for (const [x, y] of corners) {
            const i = (y * width + x) * 4
            bgR += data[i]
            bgG += data[i + 1]
            bgB += data[i + 2]
          }
          bgR /= corners.length
          bgG /= corners.length
          bgB /= corners.length

          const threshold = 36 // colors within this distance become fully transparent
          const feather = 28 // soft-edge range for smoother anti-aliased borders

          for (let i = 0; i < data.length; i += 4) {
            const dr = data[i] - bgR
            const dg = data[i + 1] - bgG
            const db = data[i + 2] - bgB
            const distance = Math.sqrt(dr * dr + dg * dg + db * db)
            if (distance <= threshold) {
              data[i + 3] = 0
            } else if (distance <= threshold + feather) {
              const fade = (distance - threshold) / feather
              data[i + 3] = Math.round(data[i + 3] * fade)
            }
          }

          ctx.putImageData(imageData, 0, 0)

          // Crop away the now-transparent padding so the visible logo fills
          // its bounding box tightly, instead of shrinking inside empty space.
          let minX = width, minY = height, maxX = -1, maxY = -1
          const alphaThreshold = 10
          for (let y = 0; y < height; y++) {
            for (let x = 0; x < width; x++) {
              const alpha = data[(y * width + x) * 4 + 3]
              if (alpha > alphaThreshold) {
                if (x < minX) minX = x
                if (x > maxX) maxX = x
                if (y < minY) minY = y
                if (y > maxY) maxY = y
              }
            }
          }

          if (maxX < minX || maxY < minY) {
            // Nothing visible was detected (e.g. fully flat image) - keep as-is.
            resolve(canvas.toDataURL('image/png'))
            return
          }

          const padding = Math.round(Math.max(maxX - minX, maxY - minY) * 0.04)
          const cropX = Math.max(0, minX - padding)
          const cropY = Math.max(0, minY - padding)
          const cropWidth = Math.min(width, maxX + padding + 1) - cropX
          const cropHeight = Math.min(height, maxY + padding + 1) - cropY

          const croppedCanvas = document.createElement('canvas')
          croppedCanvas.width = cropWidth
          croppedCanvas.height = cropHeight
          const croppedCtx = croppedCanvas.getContext('2d')
          if (!croppedCtx) {
            resolve(canvas.toDataURL('image/png'))
            return
          }
          croppedCtx.drawImage(canvas, cropX, cropY, cropWidth, cropHeight, 0, 0, cropWidth, cropHeight)
          resolve(croppedCanvas.toDataURL('image/png'))
        } catch {
          // Canvas processing failed (e.g. unsupported format) - keep the original image.
          resolve(dataUrl)
        }
      }
      img.src = dataUrl
    }
    reader.readAsDataURL(file)
  })
}
