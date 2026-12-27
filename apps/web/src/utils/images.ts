import type { ChangeEvent } from 'react'
import { toast } from 'sonner'

export function readCoverImage(file: File): Promise<string> {
  const allowedTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/gif']
  if (!allowedTypes.includes(file.type)) return Promise.reject(new Error('Choose a JPG, PNG, WebP, or GIF image'))
  if (file.size > 1_400_000) return Promise.reject(new Error('Image must be smaller than 1.4 MB'))

  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => typeof reader.result === 'string' ? resolve(reader.result) : reject(new Error('Unable to read image'))
    reader.onerror = () => reject(reader.error || new Error('Unable to read image'))
    reader.readAsDataURL(file)
  })
}

export async function handleCoverImageChange(e: ChangeEvent<HTMLInputElement>, setCoverImage: (image: string) => void) {
  const input = e.currentTarget
  const file = input.files?.[0]
  if (!file) return
  try {
    setCoverImage(await readCoverImage(file))
  } catch (error) {
    toast.error(error instanceof Error ? error.message : 'Unable to read image')
    input.value = ''
  }
}
