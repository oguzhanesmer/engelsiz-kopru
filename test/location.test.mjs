import { test } from 'node:test'
import assert from 'node:assert/strict'
import { areas } from '../common.js'
import { districtAt, districtsReady, loadDistricts, resolveSavedArea } from '../src/location.js'

test('GPS ile komşu ilçeleri ayırır ve gerçek koordinatı korur', async () => {
  const position = Object.freeze([39.79, 30.505])
  // Sınır verisi yalnızca gerektiğinde yüklenir.
  assert.equal(await resolveSavedArea('Ev', position), 'Ev')
  assert.equal(districtsReady(), false)
  await loadDistricts()
  assert.equal(districtAt(position), 'Tepebaşı, Eskişehir')
  assert.equal(districtAt([39.765, 30.52]), 'Odunpazarı, Eskişehir')
  for (const [name, point] of Object.entries(areas)) assert.equal(districtAt(point), name)
  assert.equal(await resolveSavedArea('Cihaz konumu', position), 'Tepebaşı, Eskişehir')
  assert.equal(districtAt([0, 0]), '')
  assert.equal(districtAt(null), '')
})
