// Simple multi-step form logic with localStorage, summary, and basic highlighting
const steps = Array.from(document.querySelectorAll('section.step'));
const indicators = Array.from(document.querySelectorAll('.step-indicator'));

function showStep(n) {
  steps.forEach(s => s.classList.remove('active'));
  indicators.forEach(i => i.classList.remove('active'));
  const step = steps[n-1];
  step.classList.add('active');
  indicators[n-1].classList.add('active');
  window.scrollTo({ top: 0, behavior: 'smooth' });
  if (n === 6) buildSummary();
}

document.querySelectorAll('.next').forEach(btn => {
  btn.addEventListener('click', () => {
    const current = steps.findIndex(s => s.classList.contains('active')) + 1;
    showStep(Math.min(current + 1, steps.length));
  });
});
document.querySelectorAll('.back').forEach(btn => {
  btn.addEventListener('click', () => {
    const current = steps.findIndex(s => s.classList.contains('active')) + 1;
    showStep(Math.max(current - 1, 1));
  });
});

// Evans Index auto-calc
const fhInput = document.getElementById('fhWidth');
const skullInput = document.getElementById('skullWidth');
const evansField = document.getElementById('evansIndex');
function updateEvans() {
  const fh = parseFloat(fhInput.value);
  const skull = parseFloat(skullInput.value);
  if (fh > 0 && skull > 0) {
    const ei = fh / skull;
    evansField.value = ei.toFixed(3);
    evansField.style.color = ei >= 0.30 ? '#0b7a2b' : '#a12f2f';
  } else {
    evansField.value = '';
    evansField.style.color = '#0b1324';
  }
}
[fhInput, skullInput].forEach(i => i.addEventListener('input', updateEvans));

function getVal(id, type='value') {
  const el = document.getElementById(id);
  if (!el) return null;
  return type === 'checked' ? el.checked : el.value;
}

function percentChange(pre, post, lowerIsBetter=false) {
  if (pre == null || post == null || isNaN(pre) || isNaN(post) || pre <= 0) return null;
  if (lowerIsBetter) {
    // reduction is improvement
    return ((pre - post) / pre) * 100;
  } else {
    // increase is improvement
    return ((post - pre) / pre) * 100;
  }
}

function buildSummary() {
  // Triad
  const triad = {
    gait: getVal('gaitDist', 'checked'),
    cognitive: getVal('cognitiveDecline', 'checked'),
    urinary: getVal('urinaryIssues', 'checked')
  };
  const triadCount = Object.values(triad).filter(Boolean).length;

  // Exam
  const tug = parseFloat(getVal('tug'));
  const tenMWT = parseFloat(getVal('tenMWT'));

  // Imaging
  const evans = parseFloat(getVal('evansIndex'));
  const desh = getVal('desh', 'checked');
  const pv = getVal('pvChanges', 'checked');
  const imagingSupport = (evans >= 0.30 ? 1 : 0) + (desh ? 1 : 0) + (pv ? 1 : 0);

  const imagingExclusions = ['tumor','hemorrhage','obstructiveHydro','severeAtrophy','multipleInfarcts']
    .map(id => getVal(id, 'checked'))
    .some(Boolean);

  // Tap test
  const pre10 = parseFloat(getVal('pre10m'));
  const post10 = parseFloat(getVal('post10m'));
  const preTug = parseFloat(getVal('preTug'));
  const postTug = parseFloat(getVal('postTug'));

  const imp10 = percentChange(pre10, post10, true); // lower time is improvement
  const impTug = percentChange(preTug, postTug, true);

  const notable10 = (imp10 != null && imp10 >= 20);
  const notableTug = (impTug != null && impTug >= 20);
  const tapSupport = [notable10, notableTug].some(Boolean);

  // Exclusions (clinical/mimics excluded?)
  const exclusions = {
    alz: getVal('alzheimersExcluded', 'checked'),
    park: getVal('parkinsonsExcluded', 'checked'),
    vas: getVal('vascularExcluded', 'checked'),
    b12: getVal('b12Excluded', 'checked'),
    thyroid: getVal('thyroidExcluded', 'checked')
  };

  // Simple, cautious heuristic (not a diagnostic score)
  let overall = 'Inconclusive';
  let color = '#6b7a99';
  if (triadCount >= 2 && imagingSupport >= 1 && !imagingExclusions) {
    overall = 'Findings consistent with possible NPH — consider specialist evaluation';
    color = '#0b7a2b';
  }
  if (imagingExclusions) {
    overall = 'Alternative intracranial pathology flagged — manage per local protocols';
    color = '#a12f2f';
  }

  // Build text
  const lines = [];
  lines.push(`Patient: ${getVal('patientId') || '—'} | Age: ${getVal('age') || '—'} | Onset: ${getVal('onsetMonths') || '—'} months`);
  lines.push('\nHakim’s triad:');
  lines.push(`• Gait: ${triad.gait ? '✔' : '✖'}   • Cognitive: ${triad.cognitive ? '✔' : '✖'}   • Urinary: ${triad.urinary ? '✔' : '✖'}   (count ${triadCount}/3)`);

  lines.push('\nExam:');
  lines.push(`• TUG: ${isNaN(tug) ? '—' : tug + ' s'}   • 10‑m time: ${isNaN(tenMWT) ? '—' : tenMWT + ' s'}   • Cognitive: ${getVal('cogScore') || '—'}`);

  lines.push('\nImaging:');
  lines.push(`• Evans Index: ${isNaN(evans) ? '—' : evans.toFixed(3)} ${(!isNaN(evans) && evans >= 0.30) ? '(supports ventriculomegaly)' : ''}`);
  lines.push(`• DESH: ${desh ? '✔' : '✖'}   • Periventricular changes: ${pv ? '✔' : '✖'}`);
  if (imagingExclusions) lines.push('• ⚠ Exclusion flags present (mass/hemorrhage/obstructive hydro/severe atrophy/infarcts)');
  
  lines.push('\nTap test:');
  const fmt = (v) => (v==null || isNaN(v)) ? '—' : v.toFixed(1) + ' s';
  lines.push(`• 10‑m pre/post: ${fmt(pre10)} → ${fmt(post10)}   Δ% improvement: ${imp10==null? '—' : imp10.toFixed(0)+'%'}`);
  lines.push(`• TUG pre/post:  ${fmt(preTug)} → ${fmt(postTug)}   Δ% improvement: ${impTug==null? '—' : impTug.toFixed(0)+'%'}`);
  if (tapSupport) lines.push('• Notable improvement flagged (≥20% in either metric).');

  lines.push('\nExclusions (mimics unlikely):');
  lines.push(`• Alzheimer’s: ${exclusions.alz ? '✔' : '—'}  • Parkinson’s: ${exclusions.park ? '✔' : '—'}  • Vascular: ${exclusions.vas ? '✔' : '—'}  • B12: ${exclusions.b12 ? '✔' : '—'}  • Thyroid: ${exclusions.thyroid ? '✔' : '—'}`);

  lines.push('\nNotes:');
  const noteBlocks = ['notesSym','notesExam','notesImaging','notesTap','notesExclude']
    .map(id => document.getElementById(id).value || '')
    .filter(t => t.trim().length);
  lines.push(noteBlocks.length ? noteBlocks.join('\n— — —\n') : '—');

  lines.push('\nOverall:');
  lines.push(overall);

  const summary = document.getElementById('summary');
  summary.textContent = lines.join('\n');
  summary.style.borderColor = color;
}

// Local save/load
function gatherFormData() {
  const ids = [
    'patientId','age','onsetMonths',
    'gaitDist','cognitiveDecline','urinaryIssues','notesSym',
    'tug','tenMWT','cogScore','parkinsonism','focalDeficits','neuropathy','notesExam',
    'fhWidth','skullWidth','evansIndex','desh','pvChanges','tumor','hemorrhage','obstructiveHydro','severeAtrophy','multipleInfarcts','notesImaging',
    'pre10m','post10m','preTug','postTug','csfRemoved','reassessTime','notesTap',
    'alzheimersExcluded','parkinsonsExcluded','vascularExcluded','b12Excluded','thyroidExcluded','notesExclude'
  ];
  const data = {};
  ids.forEach(id => {
    const el = document.getElementById(id);
    if (!el) return;
    data[id] = (el.type === 'checkbox') ? el.checked : el.value;
  });
  return data;
}

function populateForm(data) {
  Object.entries(data || {}).forEach(([id, val]) => {
    const el = document.getElementById(id);
    if (!el) return;
    if (el.type === 'checkbox') el.checked = !!val;
    else el.value = val;
  });
  updateEvans();
}

document.getElementById('saveLocal').addEventListener('click', () => {
  const data = gatherFormData();
  localStorage.setItem('nph_checklist', JSON.stringify(data));
  alert('Saved to browser storage.');
});
document.getElementById('loadLocal').addEventListener('click', () => {
  const raw = localStorage.getItem('nph_checklist');
  if (!raw) return alert('No saved data found.');
  try { populateForm(JSON.parse(raw)); alert('Loaded saved data.'); } catch(e) { alert('Could not load saved data.'); }
});
document.getElementById('exportJson').addEventListener('click', () => {
  const data = gatherFormData();
  const blob = new Blob([JSON.stringify(data, null, 2)], {type: 'application/json'});
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = (data.patientId || 'nph_checklist') + '.json';
  a.click();
  URL.revokeObjectURL(url);
});
document.getElementById('printReport').addEventListener('click', () => {
  buildSummary();
  window.print();
});
document.getElementById('resetAll').addEventListener('click', () => {
  if (!confirm('Clear all fields?')) return;
  localStorage.removeItem('nph_checklist');
  window.location.reload();
});

// init
showStep(1);
