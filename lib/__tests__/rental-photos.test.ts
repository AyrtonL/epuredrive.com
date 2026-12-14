import { rentalPhotoPath, rentalPhotoFileError, RENTAL_PHOTO_MAX_FILE_SIZE } from '../rentals/photos'

describe('rentalPhotoPath', () => {
  it('starts with the tenant folder and keeps the extension', () => {
    const p = rentalPhotoPath('t1', 'r1', 'pickup', 'IMG_0001.HEIC', 1000)
    expect(p).toMatch(/^t1\/r1\/pickup-1000-[a-z0-9]+\.heic$/)
  })

  it('falls back to jpg for odd or missing extensions', () => {
    expect(rentalPhotoPath('t1', 'r1', 'return', 'photo', 5)).toMatch(/\.jpg$/)
    expect(rentalPhotoPath('t1', 'r1', 'return', 'x.../../evil', 5)).toMatch(/\.jpg$/)
  })
})

describe('rentalPhotoFileError', () => {
  it('accepts images under the limit', () => {
    expect(rentalPhotoFileError({ type: 'image/jpeg', size: 1000 })).toBeNull()
  })

  it('rejects other types and big files', () => {
    expect(rentalPhotoFileError({ type: 'application/pdf', size: 10 })).toMatch(/Only photos/)
    expect(rentalPhotoFileError({ type: 'image/png', size: RENTAL_PHOTO_MAX_FILE_SIZE + 1 })).toMatch(/15MB/)
  })
})
