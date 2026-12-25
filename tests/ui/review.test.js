import { afterEach, describe, expect, it } from 'vitest';
import { getReviewDays, hideReview, showReview } from '../../src/ui/review.js';
import { makeAppointment, makeDay } from '../helpers.js';

function mount() {
  document.body.innerHTML = `
    <section id="review-section" hidden>
      <p id="review-info"></p>
      <div id="review-days"></div>
    </section>
  `;
}

describe('review draft', () => {
  afterEach(() => {
    hideReview();
    document.body.innerHTML = '';
  });

  it('should render extracted days and read corrected values back', () => {
    mount();
    showReview([
      makeDay({
        appointments: [makeAppointment({ title: 'Essenszeit' })],
      }),
    ]);

    expect(document.getElementById('review-section').hidden).toBe(false);
    expect(document.querySelector('.tree-label').textContent).toBe('23. Dec 2026 - Wednesday');
    expect(document.querySelector('[data-field="highlighted"]')).toBeNull();
    const title = document.querySelector('[data-field="title"]');
    title.value = 'Aufnahmeuntersuchung';
    const days = getReviewDays();
    expect(days).toHaveLength(1);
    expect(days[0].appointments[0].title).toBe('Aufnahmeuntersuchung');
  });
});
