// Review roster from the Evolution Engine tort registry. Selection is in-memory only.
const topics = {
  products: [
    'Hernia mesh',
    'Olympus endoscope',
    'Encore hip implant',
    'FreeStyle Libre 3 sensor',
    'Ocaliva',
    'Dupixent',
    'Hair dye',
    'Nitrous oxide products',
    'Baby food',
    'IVF genetic testing',
  ],
  exposure: [
    'PFAS exposure near Malmstrom Air Force Base',
    'Coldwater Creek contamination',
    'PCE or 1,4-dioxane exposure',
  ],
  abuse: [
    'Human trafficking and hotel liability',
    'Rideshare sexual assault',
    'Online child exploitation',
    'Dating app sexual assault',
    'Social media harm',
    'Online gambling and sports betting harm',
  ],
};

const guidance = {
  products: [
    'If you have them, keep the product name and approximately when you used it.',
    'Set aside packaging, records, or documents you already have.',
    'Write down the questions you’d want a lawyer to answer.',
  ],
  exposure: [
    'Note the location and approximate dates you remember.',
    'Keep copies of any notices or records you already have.',
    'A lawyer can explain what details matter for your situation.',
  ],
  abuse: [
    'You can start with an approximate time and place, if you want to.',
    'You can ask how your information will be handled before sharing it.',
    'It’s okay to pause and return when you’re ready.',
  ],
  unsure: [
    'Start with the general type of issue and when it happened.',
    'Keep any documents you already have somewhere private.',
    'Write down what you’d want to ask before sharing details.',
  ],
};

const categoryButtons = [...document.querySelectorAll('[data-category]')];
const topicList = document.getElementById('topic-list');
const nextStep = document.getElementById('next-step');
const nextTitle = document.getElementById('next-title');
const nextCopy = document.getElementById('next-copy');
const nextDetails = document.getElementById('next-details');

function showNextStep(category, topic, selectedButton) {
  for (const button of topicList.querySelectorAll('button')) {
    button.setAttribute('aria-pressed', String(button === selectedButton));
  }
  nextTitle.textContent = topic;
  nextCopy.textContent = 'Here are a few things that may help you prepare for a conversation.';
  nextDetails.replaceChildren(...guidance[category].map(text => {
    const item = document.createElement('li');
    item.textContent = text;
    return item;
  }));
  nextStep.hidden = false;
  nextTitle.focus();
}

function renderCategory(category) {
  for (const button of categoryButtons) {
    button.setAttribute('aria-pressed', String(button.dataset.category === category));
  }
  nextStep.hidden = true;
  topicList.replaceChildren(...topics[category].map(topic => {
    const row = document.createElement('li');
    const button = document.createElement('button');
    button.type = 'button';
    button.setAttribute('aria-pressed', 'false');
    button.textContent = topic;
    const arrow = document.createElement('span');
    arrow.setAttribute('aria-hidden', 'true');
    arrow.textContent = '→';
    button.append(arrow);
    button.addEventListener('click', () => showNextStep(category, topic, button));
    row.append(button);
    return row;
  }));
}

for (const button of categoryButtons) {
  button.addEventListener('click', () => renderCategory(button.dataset.category));
}
document.getElementById('unsure').addEventListener('click', () => showNextStep('unsure', 'If you’re unsure where to start'));
renderCategory('products');
