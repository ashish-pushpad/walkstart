import type { ChangeEvent } from 'react'
import { toast } from 'sonner'

const MAX_IMAGE_BYTES = 1_400_000
const MAX_DIMENSION = 1600
const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif']

function readAsDataUrl(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => typeof reader.result === 'string' ? resolve(reader.result) : reject(new Error('Unable to read image'))
    reader.onerror = () => reject(reader.error || new Error('Unable to read image'))
    reader.readAsDataURL(file)
  })
}

function estimateDataUrlBytes(dataUrl: string): number {
  const base64 = dataUrl.split(',')[1] || ''
  const padding = base64.endsWith('==') ? 2 : base64.endsWith('=') ? 1 : 0
  return Math.floor((base64.length * 3) / 4) - padding
}

function compressImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file)
    const image = new Image()
    image.onload = () => {
      URL.revokeObjectURL(objectUrl)
      const scale = Math.min(1, MAX_DIMENSION / Math.max(image.width, image.height))
      const width = Math.max(1, Math.round(image.width * scale))
      const height = Math.max(1, Math.round(image.height * scale))
      const canvas = document.createElement('canvas')
      canvas.width = width
      canvas.height = height
      const ctx = canvas.getContext('2d')
      if (!ctx) return reject(new Error('Unable to process image'))
      ctx.drawImage(image, 0, 0, width, height)

      for (const quality of [0.85, 0.72, 0.58, 0.45]) {
        const dataUrl = canvas.toDataURL('image/jpeg', quality)
        if (estimateDataUrlBytes(dataUrl) <= MAX_IMAGE_BYTES) {
          return resolve(dataUrl)
        }
      }
      reject(new Error('Image is still too large after compression. Try another photo.'))
    }
    image.onerror = () => {
      URL.revokeObjectURL(objectUrl)
      reject(new Error('Could not open this image. Try a JPG, PNG, or WebP photo.'))
    }
    image.src = objectUrl
  })
}

export async function readCoverImage(file: File): Promise<string> {
  const isAllowed = ALLOWED_TYPES.includes(file.type)
  const isOtherImage = file.type.startsWith('image/')
  if (!isAllowed && !isOtherImage) {
    throw new Error('Choose a JPG, PNG, WebP, or GIF image')
  }
  // Direct fast path for small supported images; compress camera shots or other image types (e.g. HEIC)
  if (isAllowed && file.size <= MAX_IMAGE_BYTES) {
    return readAsDataUrl(file)
  }
  return compressImage(file)
}

export async function handleCoverImageChange(e: ChangeEvent<HTMLInputElement>, setCoverImage: (image: string) => void) {
  const input = e.currentTarget
  const file = input.files?.[0]
  if (!file) return
  try {
    setCoverImage(await readCoverImage(file))
  } catch (error) {
    toast.error(error instanceof Error ? error.message : 'Unable to read image')
  } finally {
    // Always reset so selecting or retaking the same photo triggers onChange again
    input.value = ''
  }
}
