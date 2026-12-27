import { useRef } from 'react'
import { Camera, ImagePlus, X } from 'lucide-react'
import { handleCoverImageChange } from '../../utils/images'

type ImagePickerProps = {
  image: string
  onChange: (image: string) => void
  label?: string
}

export function ImagePicker({ image, onChange, label = 'Add an image' }: ImagePickerProps) {
  const galleryInputRef = useRef<HTMLInputElement>(null)
  const cameraInputRef = useRef<HTMLInputElement>(null)

  return (
    <div className="full image-picker">
      <span className="image-picker-label">{label}</span>
      <input
        ref={galleryInputRef}
        className="sr-only"
        type="file"
        accept="image/jpeg,image/png,image/webp,image/gif"
        tabIndex={-1}
        aria-hidden="true"
        onChange={event => handleCoverImageChange(event, onChange)}
      />
      <input
        ref={cameraInputRef}
        className="sr-only"
        type="file"
        accept="image/*"
        capture="environment"
        tabIndex={-1}
        aria-hidden="true"
        onChange={event => handleCoverImageChange(event, onChange)}
      />

      <div className="image-picker-actions">
        <button
          type="button"
          className="button secondary small"
          onClick={() => galleryInputRef.current?.click()}
        >
          <ImagePlus size={16} /> Choose photo
        </button>
        <button
          type="button"
          className="button secondary small"
          onClick={() => cameraInputRef.current?.click()}
        >
          <Camera size={16} /> Take photo
        </button>
      </div>

      {image && (
        <div className="image-picker-preview">
          <img className="cover-image-preview" src={image} alt="Recommendation preview" />
          <button
            type="button"
            className="image-picker-remove"
            onClick={() => onChange('')}
            aria-label="Remove selected image"
          >
            <X size={16} />
          </button>
        </div>
      )}
    </div>
  )
}
