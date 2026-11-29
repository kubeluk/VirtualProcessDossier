// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import SiteFooter from '../../src/components/SiteFooter.vue'

describe('site footer', () => {
  const wrapper = mount(SiteFooter)

  it('shows the project, funder and research institution logos with alt text', () => {
    const images = wrapper.findAll('img')
    expect(images).toHaveLength(4)
    for (const image of images) expect(image.attributes('alt')).toBeTruthy()
  })

  it('credits the DFG under "Funded by"', () => {
    const group = wrapper
      .findAll('.logo-group')
      .find((g) => g.get('.logo-caption').text() === 'Funded by')
    expect(group?.get('img').attributes('alt')).toContain('DFG')
  })

  it('opens external links in a new tab without an opener', () => {
    const links = wrapper.findAll('a')
    expect(links.length).toBeGreaterThan(0)
    for (const link of links) {
      expect(link.attributes('target')).toBe('_blank')
      expect(link.attributes('rel')).toBe('noopener noreferrer')
    }
  })
})
