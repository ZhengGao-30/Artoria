import { expect, it, vi } from 'vitest'
import type * as BrandModule from './brand-config'

it('rebrands copy but never an interpolated name that contains the upstream name', async () => {
  const { applyBrandNameExcept, BRAND } =
    await vi.importActual<typeof BrandModule>('./brand-config')
  const brand = BRAND.displayName
  expect(applyBrandNameExcept('Delete Orca docs? Orca keeps no copy.', ['Orca docs'])).toBe(
    `Delete Orca docs? ${brand} keeps no copy.`
  )
  expect(applyBrandNameExcept('Orca and Orca', [])).toBe(`${brand} and ${brand}`)
})

it('derives Windows executable, uninstaller, and userData directory names from productName', async () => {
  const {
    BRAND,
    brandUserDataDirName,
    brandWindowsExecutableFilename,
    brandWindowsExecutableName,
    brandWindowsUninstallerFilename
  } = await vi.importActual<typeof BrandModule>('./brand-config')
  expect(brandUserDataDirName()).toBe(BRAND.productName)
  expect(brandWindowsExecutableName()).toBe(BRAND.productName)
  expect(brandWindowsExecutableFilename()).toBe(`${BRAND.productName}.exe`)
  expect(brandWindowsUninstallerFilename()).toBe(`Uninstall ${BRAND.productName}.exe`)
})
