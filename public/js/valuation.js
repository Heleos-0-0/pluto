const POSTCODE_MULTIPLIERS = {
  NW3: 1.42, NW5: 1.18, NW6: 1.12, NW8: 1.55, NW11: 1.28,
  N2: 1.22, N3: 1.08, N6: 1.15, N8: 1.0, N10: 1.05, N19: 1.02,
  N22: 0.88, N4: 0.95, N15: 0.92, N16: 1.0, N1: 1.25, N5: 0.98,
  N7: 1.08, N1C: 1.65, EC: 1.5, WC: 1.7, W1: 1.85, W2: 1.6,
  W8: 1.75, W11: 1.55, SW1: 1.8, SW3: 1.72, SW7: 1.65, SE1: 1.35,
  E1: 1.15, E2: 1.05, E8: 1.08, E17: 0.9,
};

const RENTAL_BASE = {
  studio: 1350,
  1: 1650,
  2: 2150,
  3: 2950,
  4: 3850,
  5: 4800,
};

const SALE_BASE = {
  studio: 320000,
  1: 425000,
  2: 575000,
  3: 825000,
  4: 1100000,
  5: 1450000,
};

function countWords(text) {
  return text.trim() ? text.trim().split(/\s+/).length : 0;
}

function parsePostcodeArea(postcode) {
  const cleaned = postcode.toUpperCase().replace(/\s+/g, '');
  const match = cleaned.match(/^([A-Z]{1,2}\d{1,2}[A-Z]?)/);
  return match ? match[1] : '';
}

function getPostcodeMultiplier(postcode) {
  const area = parsePostcodeArea(postcode);
  if (POSTCODE_MULTIPLIERS[area]) return POSTCODE_MULTIPLIERS[area];

  const prefix = area.match(/^([A-Z]+)/)?.[1];
  const district = area.match(/^([A-Z]+\d+)/)?.[1];
  if (district && POSTCODE_MULTIPLIERS[district]) return POSTCODE_MULTIPLIERS[district];

  const fallbacks = { N: 1.0, NW: 1.15, W: 1.4, SW: 1.45, SE: 1.2, E: 1.05, EC: 1.5, WC: 1.7 };
  return fallbacks[prefix] || 1.0;
}

function bedKey(bedrooms, propertyType) {
  if (propertyType === 'studio' || bedrooms === '0') return 'studio';
  const n = Math.min(parseInt(bedrooms, 10) || 2, 5);
  return String(n >= 5 ? 5 : n);
}

function propertyTypeMultiplier(type) {
  return { flat: 1.0, house: 1.18, maisonette: 1.06, studio: 0.92, commercial: 1.35 }[type] || 1.0;
}

function conditionMultiplier(condition) {
  return { excellent: 1.12, good: 1.0, average: 0.92, poor: 0.82 }[condition] || 1.0;
}

function furnishingMultiplier(furnishing, isRental) {
  if (!isRental) return 1.0;
  return { unfurnished: 1.0, part: 1.04, furnished: 1.08 }[furnishing] || 1.0;
}

function outdoorMultiplier(outdoor) {
  return { none: 1.0, balcony: 1.05, garden: 1.1, both: 1.15 }[outdoor] || 1.0;
}

function parkingMultiplier(parking, isRental) {
  const map = { none: 1.0, street: 1.0, permit: 1.02, offroad: isRental ? 1.08 : 1.06 };
  return map[parking] || 1.0;
}

function bathroomMultiplier(bathrooms, bedrooms) {
  const beds = parseInt(bedrooms, 10) || 2;
  const baths = parseInt(bathrooms, 10) || 1;
  if (beds >= 3 && baths >= 2) return 1.05;
  if (beds >= 2 && baths >= 2) return 1.03;
  return 1.0;
}

function sqftMultiplier(sqft, key, isRental) {
  if (!sqft || sqft <= 0) return 1.0;
  const expected = { studio: 450, 1: 600, 2: 850, 3: 1100, 4: 1400, 5: 1800 }[key] || 850;
  const ratio = sqft / expected;
  if (ratio > 1.35) return isRental ? 1.12 : 1.1;
  if (ratio > 1.15) return 1.06;
  if (ratio < 0.75) return 0.9;
  if (ratio < 0.9) return 0.95;
  return 1.0;
}

function analyseAdditionalInfo(text, isRental) {
  const lower = text.toLowerCase();
  let multiplier = 1.0;
  const notes = [];

  const premium = ['refurbished', 'renovated', 'new kitchen', 'new bathroom', 'recently updated', 'modernised', 'luxury', 'period features'];
  const negative = ['needs work', 'dated', 'short lease', 'service charge', 'ground rent', 'noise', 'main road', 'no lift'];

  premium.forEach(kw => {
    if (lower.includes(kw)) { multiplier += 0.025; notes.push(`Premium feature: "${kw}"`); }
  });
  negative.forEach(kw => {
    if (lower.includes(kw)) { multiplier -= 0.03; notes.push(`Consideration: "${kw}"`); }
  });

  if (lower.includes('long lease') || lower.includes('share of freehold')) {
    multiplier += isRental ? 0.01 : 0.04;
    notes.push('Long lease / share of freehold');
  }

  return { multiplier: Math.max(0.85, Math.min(1.2, multiplier)), notes: notes.slice(0, 4) };
}

function formatCurrency(amount, isRental) {
  const step = isRental ? 25 : 1000;
  const rounded = Math.round(amount / step) * step;
  return new Intl.NumberFormat('en-GB', {
    style: 'currency',
    currency: 'GBP',
    maximumFractionDigits: 0,
  }).format(rounded);
}

function calculateValuation(data) {
  const isRental = data.valuationType === 'rental';
  const bed = bedKey(data.bedrooms, data.propertyType);
  const baseTable = isRental ? RENTAL_BASE : SALE_BASE;
  let value = baseTable[bed] || baseTable[2];

  const factors = [];
  const postcodeMult = getPostcodeMultiplier(data.postcode);
  value *= postcodeMult;
  factors.push(`Postcode (${parsePostcodeArea(data.postcode) || 'London'}): ${Math.round((postcodeMult - 1) * 100)}% vs base`);

  const typeMult = propertyTypeMultiplier(data.propertyType);
  value *= typeMult;
  if (typeMult !== 1) factors.push(`Property type: ${Math.round((typeMult - 1) * 100)}%`);

  value *= conditionMultiplier(data.condition);
  value *= furnishingMultiplier(data.furnishing, isRental);
  value *= outdoorMultiplier(data.outdoor);
  value *= parkingMultiplier(data.parking, isRental);
  value *= bathroomMultiplier(data.bathrooms, data.bedrooms);
  value *= sqftMultiplier(parseInt(data.sqft, 10), bed, isRental);

  const textAnalysis = analyseAdditionalInfo(data.additionalInfo || '', isRental);
  value *= textAnalysis.multiplier;
  textAnalysis.notes.forEach(note => factors.push(note));

  const variance = isRental ? 0.07 : 0.05;

  return {
    mid: value,
    low: value * (1 - variance),
    high: value * (1 + variance),
    factors,
    isRental,
  };
}

function openModal(result, data) {
  const modal = document.getElementById('valuationModal');
  const priceEl = document.getElementById('modalPrice');
  const rangeEl = document.getElementById('modalRange');
  const addressEl = document.getElementById('modalAddress');
  const factorsEl = document.getElementById('modalFactors');
  const noteEl = document.getElementById('modalNote');

  document.getElementById('modalTitle').textContent =
    result.isRental ? 'Estimated rental value' : 'Estimated sale price';

  priceEl.textContent = formatCurrency(result.mid, result.isRental) + (result.isRental ? ' pcm' : '');
  rangeEl.textContent =
    `Typical range: ${formatCurrency(result.low, result.isRental)} – ${formatCurrency(result.high, result.isRental)}` +
    (result.isRental ? ' per month' : '');

  if (result.isRental) {
    rangeEl.textContent += ` · ~${formatCurrency(result.mid / 4.33, true)}/week`;
  }

  const bedLabel = data.bedrooms === '0' ? 'Studio' : `${data.bedrooms} bed`;
  addressEl.textContent = `${data.address}, ${data.postcode.toUpperCase()} · ${bedLabel} ${data.propertyType}`;

  factorsEl.innerHTML = result.factors.map(f => `<li>${f}</li>`).join('');
  noteEl.textContent =
    'This estimate uses London market benchmarks and the details you provided. For an accurate figure, our agents can visit your property — free and with no obligation.';

  modal.classList.add('valuation-modal--open');
  modal.setAttribute('aria-hidden', 'false');
  document.body.style.overflow = 'hidden';
}

function closeModal() {
  const modal = document.getElementById('valuationModal');
  modal.classList.remove('valuation-modal--open');
  modal.setAttribute('aria-hidden', 'true');
  document.body.style.overflow = '';
}

const form = document.getElementById('valuationForm');
const additionalInfo = document.getElementById('additionalInfo');
const wordCountNum = document.getElementById('wordCountNum');
const wordCountWrap = document.getElementById('wordCount');

if (additionalInfo) {
  additionalInfo.addEventListener('input', () => {
    const words = countWords(additionalInfo.value);
    wordCountNum.textContent = words;
    wordCountWrap.classList.toggle('word-count--limit', words >= 500);

    if (words > 500) {
      additionalInfo.value = additionalInfo.value.trim().split(/\s+/).slice(0, 500).join(' ');
      wordCountNum.textContent = 500;
    }
  });
}

if (form) {
  form.addEventListener('submit', e => {
    e.preventDefault();

    if (countWords(additionalInfo?.value || '') > 500) {
      alert('Additional information must be 500 words or fewer.');
      return;
    }

    if (!form.checkValidity()) {
      form.reportValidity();
      return;
    }

    openModal(calculateValuation(Object.fromEntries(new FormData(form))), Object.fromEntries(new FormData(form)));
  });
}

document.getElementById('modalClose')?.addEventListener('click', closeModal);
document.getElementById('modalDismiss')?.addEventListener('click', closeModal);
document.getElementById('modalBackdrop')?.addEventListener('click', closeModal);
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeModal(); });
