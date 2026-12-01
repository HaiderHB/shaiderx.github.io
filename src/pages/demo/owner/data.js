// Sample menus for the Owner demo page. Every restaurant is fictional; the menu photos were composed
// for this demo (tools/make-menus.cjs) and the recorded runs came through the real extract route
// (tools/run-eval.mjs), written by the script, not by hand.
import campaignExample from './campaign-example.json';
import evalResults from './eval.json';
import examples from './examples.json';
import images from './tools/images.json';

export const IMAGE_DIR = '/demo-assets/owner/menus';
export const imageFor = id => ({ src: `${IMAGE_DIR}/${id}.jpg`, ...images[id] });

/** brand: the colours the generated ordering page uses for that restaurant. */
export const SAMPLES = [
  {
    id: 'nonna',
    name: "Nonna Rosa's Trattoria",
    short: 'Nonna Rosa’s',
    kind: 'Paper menu, phone photo',
    hard: 'A coffee ring on one price, one market-price dish',
    brand: { ink: '#2b1d14', accent: '#8c2f1c', soft: '#f6efe1' },
  },
  {
    id: 'ginger',
    name: 'Lucky Ginger Noodle House',
    short: 'Lucky Ginger',
    kind: 'Two columns, steep angle',
    hard: 'Dot leaders, a crease across one price',
    brand: { ink: '#1d1a17', accent: '#b3261e', soft: '#fbf6ec' },
  },
  {
    id: 'juniper',
    name: 'Juniper Street Diner',
    short: 'Juniper Street',
    kind: 'Laminated card',
    hard: 'Glare washes out one price',
    brand: { ink: '#14213d', accent: '#d1495b', soft: '#fffdf7' },
  },
  {
    id: 'lumbre',
    name: 'Taquería La Lumbre',
    short: 'La Lumbre',
    kind: 'Chalkboard',
    hard: 'Handwriting, add-ons in a side note',
    brand: { ink: '#1f2523', accent: '#c78a00', soft: '#fbf7ea' },
  },
].map(sample => ({ ...sample, image: imageFor(sample.id) }));

export const sampleById = id => SAMPLES.find(sample => sample.id === id);

export const EXAMPLES = examples;
export const EVAL = evalResults;
export const CAMPAIGN = campaignExample;

export const UPLOAD_BRAND = { ink: '#1c1b1f', accent: '#c2410c', soft: '#faf7f2' };
