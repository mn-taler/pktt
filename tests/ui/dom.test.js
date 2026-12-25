import { describe, expect, it } from 'vitest';
import { bindDisclosure, bindSectionToggle } from '../../src/ui/dom.js';

describe('bindDisclosure', () => {
  it('should toggle hidden and aria-expanded', () => {
    const toggle = document.createElement('button');
    const panel = document.createElement('div');
    panel.hidden = true;
    toggle.setAttribute('aria-expanded', 'false');
    bindDisclosure(toggle, panel);

    toggle.click();
    expect(panel.hidden).toBe(false);
    expect(toggle.getAttribute('aria-expanded')).toBe('true');
  });
});

describe('bindSectionToggle', () => {
  it('should add the header arrow and collapse the section body', () => {
    const toggle = document.createElement('button');
    const panel = document.createElement('div');
    toggle.setAttribute('aria-expanded', 'true');
    bindSectionToggle(toggle, panel);
    expect(toggle.querySelector('.tree-arrow')).toBeTruthy();
    toggle.click();
    expect(panel.hidden).toBe(true);
  });
});
