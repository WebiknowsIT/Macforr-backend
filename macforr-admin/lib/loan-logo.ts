export const LOAN_LOGO_MAX_BYTES = 2 * 1024 * 1024 // 2MB
export const LOAN_LOGO_MAX_WIDTH = 1024
export const LOAN_LOGO_MAX_HEIGHT = 1024
export const LOAN_LOGO_MIN_WIDTH = 64
export const LOAN_LOGO_MIN_HEIGHT = 64
export const LOAN_LOGO_ACCEPT = 'image/jpeg,image/png'

export function readImageDimensions(file: File): Promise<{ width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file)
    const image = new Image()

    image.onload = () => {
      URL.revokeObjectURL(objectUrl)
      resolve({ width: image.naturalWidth, height: image.naturalHeight })
    }

    image.onerror = () => {
      URL.revokeObjectURL(objectUrl)
      reject(new Error('Unable to read image dimensions.'))
    }

    image.src = objectUrl
  })
}

export async function validateLoanLogoFile(file: File): Promise<string | null> {
  if (!['image/jpeg', 'image/jpg', 'image/png'].includes(file.type)) {
    return 'Loan logo must be JPEG or PNG.'
  }

  if (file.size > LOAN_LOGO_MAX_BYTES) {
    return 'Loan logo must be 2MB or smaller.'
  }

  try {
    const { width, height } = await readImageDimensions(file)

    if (width < LOAN_LOGO_MIN_WIDTH || height < LOAN_LOGO_MIN_HEIGHT) {
      return `Loan logo must be at least ${LOAN_LOGO_MIN_WIDTH}x${LOAN_LOGO_MIN_HEIGHT}px.`
    }

    if (width > LOAN_LOGO_MAX_WIDTH || height > LOAN_LOGO_MAX_HEIGHT) {
      return `Loan logo must be at most ${LOAN_LOGO_MAX_WIDTH}x${LOAN_LOGO_MAX_HEIGHT}px (got ${width}x${height}).`
    }
  } catch {
    return 'Unable to read image dimensions.'
  }

  return null
}
