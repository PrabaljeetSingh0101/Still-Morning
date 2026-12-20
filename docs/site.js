const byId = id => document.getElementById(id);
const tabs = [...document.querySelectorAll('[role=tab]')];
const code = document.querySelector('code');
const files = {cpp:'main.cpp',python:'main.py',javascript:'index.js',rust:'main.rs',markdown:'README.md'};
const palette = {
  '#D97757':'Clay', '#F0B574':'Honey', '#D8A657':'Ochre', '#9EC477':'Meadow',
  '#89B482':'Leaf', '#8FC4AC':'Mint', '#78BFC0':'Sea Glass', '#79ABE0':'Clear Sky',
  '#8995CB':'Iris', '#AB91DE':'Violet', '#C596CF':'Orchid', '#C180A5':'Wild Rose',
  '#DD9082':'Coral', '#A39887':'Oat', '#F0E4D2':'Soft Cream'
};
let language = 'cpp';
let comparison = false;
let clipboardText = '';
let timer;

function announce(message) {
  clearTimeout(timer);
  byId('notice').textContent = message;
  timer = setTimeout(() => byId('notice').textContent = '', 1900);
}

async function copy(text, label) {
  try {
    await navigator.clipboard.writeText(text);
    announce(label + ' copied');
  } catch {
    window.prompt('Copy with Ctrl+C or ⌘C:', text);
  }
}

function display() {
  for (const tab of tabs) {
    tab.setAttribute('aria-selected', tab.id === language);
    tab.tabIndex = tab.id === language ? 0 : -1;
  }
  byId('preview').setAttribute('aria-labelledby',language);
  byId('filename').textContent = files[language];
  byId('window').classList.toggle('default', comparison);
  byId('compare').setAttribute('aria-pressed', comparison);
  byId('compare').lastChild.textContent = comparison ? 'Back to Clay' : 'Compare';
  byId('mode').textContent = comparison ? 'VS Code Dark+' : 'Claude Clay Dark';
  const lines = samples[language][comparison ? 'dark-plus' : 'clay'];
  clipboardText = lines.map(line => line.map(([word]) => word).join('')).join('\n');
  code.replaceChildren();
  for (const [index,tokens] of lines.entries()) {
    const line = document.createElement('span');
    line.className = 'line';
    line.dataset.line = index+1;
    for (const [word,hex,style] of tokens) {
      const token = document.createElement('span');
      token.textContent = word;
      token.style.color = hex;
      token.dataset.color = hex;
      if (style & 1) token.style.fontStyle = 'italic';
      if (style & 2) token.style.fontWeight = 'bold';
      line.append(token);
    }
    code.append(line);
  }
  const present = new Set(samples[language].clay.flat().map(token=>token[1]));
  document.querySelectorAll('#swatches button').forEach(button=>button.hidden = !present.has(button.value));
  document.querySelector('.help').textContent = comparison ? 'The Clay palette for this file. Click a color to copy its hex.' : 'Hover to find a color in the code. Click to copy its hex.';
}

for (const [index,tab] of tabs.entries()) {
  tab.setAttribute('aria-controls','preview');
  tab.onclick = () => {
    language = tab.id;
    byId('preview').scrollLeft = 0;
    display();
  };
  tab.onkeydown = e => {
    const target = {ArrowLeft:index-1,ArrowRight:index+1,Home:0,End:tabs.length-1}[e.key];
    if (target === undefined) return;
    e.preventDefault();
    const next = tabs[(target+tabs.length)%tabs.length];
    next.focus();
    next.click();
  };
}
byId('compare').onclick = () => {
  comparison = !comparison;
  display();
  announce(comparison ? 'VS Code Dark+' : 'Claude Clay Dark');
};
byId('copy').onclick = () => copy(clipboardText, 'Code');

function highlight(hex) {
  for (const token of code.querySelectorAll('[data-color]')) {
    token.classList.toggle('dim', !!hex && !comparison && token.dataset.color !== hex);
  }
}
for (const [hex,name] of Object.entries(palette)) {
  const swatch = document.createElement('button');
  swatch.value = hex;
  swatch.style.setProperty('--color',hex);
  swatch.innerHTML = `<i></i>${name}<small>${hex}</small>`;
  swatch.setAttribute('aria-label',`Copy ${name} ${hex}`);
  swatch.onclick = () => copy(hex,name + ' · ' + hex);
  swatch.onmouseenter = swatch.onfocus = () => highlight(hex);
  swatch.onmouseleave = swatch.onblur = () => highlight(null);
  byId('swatches').append(swatch);
}
display();
