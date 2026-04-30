// MeetMind AI — overlay.js
const SPEAKER_COLORS = ['#6c63ff','#4ecdc4','#ff6b9d','#ffd93d','#95e1d3','#a29bfe','#fd79a8'];
const speakerColorMap = {};
let colorIdx = 0;

function getSpeakerColor(name) {
  if (!speakerColorMap[name]) {
    speakerColorMap[name] = SPEAKER_COLORS[colorIdx % SPEAKER_COLORS.length];
    colorIdx++;
  }
  return speakerColorMap[name];
}

function addCaption(segment) {
  const list = document.getElementById('captions');
  const isUnknown = segment.speakerName === 'Unknown Speaker';
  const color = isUnknown ? '#ffd93d' : getSpeakerColor(segment.speakerName);

  const el = document.createElement('div');
  el.className = 'caption-item';
  el.innerHTML = `
    <span class="speaker-tag ${isUnknown ? 'unknown' : ''}" style="color:${color}">
      ${isUnknown ? '❓ Unknown' : segment.speakerName}
    </span>
    <span class="caption-text">${escapeHtml(segment.text)}</span>
  `;
  list.appendChild(el);

  // Keep max 3 captions
  while (list.children.length > 3) list.removeChild(list.firstChild);
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

// Listen for messages from content script (which relays from background)
window.addEventListener('message', (event) => {
  if (event.data?.type === 'CAPTION') {
    addCaption(event.data.segment);
  }
  if (event.data?.type === 'TOGGLE') {
    document.getElementById('overlay').style.opacity = event.data.visible ? '1' : '0';
  }
});
