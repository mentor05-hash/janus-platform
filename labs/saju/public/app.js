// 사주 로스트 웹 UI — 프레임워크 없는 단일 모듈.
const $ = (s, el = document) => el.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

const ELEMENT = {
  甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土', 己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水',
  子: '水', 丑: '土', 寅: '木', 卯: '木', 辰: '土', 巳: '火', 午: '火', 未: '土', 申: '金', 酉: '金', 戌: '土', 亥: '水',
};
const EKO = { 木: '목', 火: '화', 土: '토', 金: '금', 水: '수' };
const POS = [['hour', '시주'], ['day', '일주'], ['month', '월주'], ['year', '년주']]; // 전통 표기: 오른쪽이 년주
const POS_KO = { year: '년', month: '월', day: '일', hour: '시' };
const OPT_KO = { standard: '표준시', trueSolar: '진태양시', split: '야자시(당일 일주)', nextDay: '자시 일주 변경' };

const state = { meta: null, input: null, chart: null, candidateId: null, abort: null };

// ── 초기화 ───────────────────────────────────────────────────────
async function init() {
  const res = await fetch('/api/meta');
  state.meta = (await res.json()).data;
  const sel = $('#city');
  sel.innerHTML = state.meta.cities.map((c) => `<option value="${c.id}">${esc(c.name)}</option>`).join('') + '<option value="custom">직접 입력</option>';
  sel.addEventListener('change', () => ($('#custom-place').hidden = sel.value !== 'custom'));
  document.querySelectorAll('input[name=calendar]').forEach((r) =>
    r.addEventListener('change', () => ($('#leap-wrap').hidden = $('input[name=calendar]:checked').value !== 'lunar')),
  );
  $('select[name=accuracy]').addEventListener('change', (e) => ($('input[name=time]').disabled = e.target.value === 'unknown'));
  $('#birth-form').addEventListener('submit', onChart);
  $('#context-form').addEventListener('submit', onInterpret);
  $('#btn-copy').addEventListener('click', onCopy);
  $('#btn-stop').addEventListener('click', () => state.abort?.abort());
  if (state.meta.hasCredentials) {
    $('#model-hint').textContent = `해석 모델: ${state.meta.model} (effort ${state.meta.effort}) · 섹션 7개를 순서대로 생성하며 수 분 걸립니다.`;
  } else {
    $('#btn-interpret').disabled = true;
    $('#model-hint').textContent = 'API 키가 없어 AI 해석이 꺼져 있습니다. "프롬프트 복사"로 claude.ai 등에 붙여넣어 쓰거나, ANTHROPIC_API_KEY를 설정하고 서버를 다시 시작하세요.';
  }
}

// ── 1 → 2: 원국 계산 ─────────────────────────────────────────────
async function onChart(e) {
  e.preventDefault();
  const f = new FormData(e.target);
  $('#input-error').textContent = '';
  const accuracy = f.get('accuracy');
  const time = f.get('time');
  if (accuracy !== 'unknown' && !time) {
    $('#input-error').textContent = '출생시간을 입력하거나 정확도를 "모름"으로 선택하세요.';
    return;
  }
  let place;
  if (f.get('city') === 'custom') {
    const lon = Number(f.get('lon'));
    const tz = String(f.get('tz') || '').trim();
    if (!f.get('lon') || !tz) {
      $('#input-error').textContent = '경도와 시간대를 입력하세요.';
      return;
    }
    place = { name: '직접 입력', lon, timeZone: tz };
  } else {
    const c = state.meta.cities.find((x) => x.id === f.get('city'));
    place = { name: c.name, lon: c.lon, lat: c.lat, timeZone: c.timeZone };
  }
  const [hh, mm] = time ? time.split(':').map(Number) : [0, 0];
  state.input = {
    calendar: f.get('calendar'),
    year: Number(f.get('year')), month: Number(f.get('month')), day: Number(f.get('day')),
    leapMonth: f.get('leap') === 'on',
    time: accuracy === 'unknown' ? null : { hour: hh, minute: mm },
    timeAccuracy: accuracy,
    place,
    gender: f.get('gender'),
    today: new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Seoul' }),
  };
  const res = await fetch('/api/chart', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ input: state.input }) });
  const body = await res.json();
  if (!res.ok) {
    $('#input-error').textContent = body.error?.message ?? '계산 실패';
    return;
  }
  state.chart = body.data;
  state.candidateId = state.chart.candidates.length === 1 ? state.chart.candidates[0].id : null;
  renderChart();
  $('#step-chart').hidden = false;
  $('#step-context').hidden = false;
  $('#step-report').hidden = true;
  $('#step-chart').scrollIntoView({ behavior: 'smooth' });
}

function renderChart() {
  const c = state.chart;
  $('#clocks').innerHTML = `
    <div>입력 <b>${esc(c.clocks.wall)}</b> · ${esc(c.input.place.name ?? '')} ${esc(c.clocks.utcOffset)}${c.clocks.dstApplied ? ' (서머타임)' : ''}</div>
    <div>표준시 <b>${esc(c.clocks.standard)}</b> · 진태양시 <b>${esc(c.clocks.trueSolar)}</b> <span>(경도 ${c.clocks.longitudeCorrectionMin}분, 균시차 ${c.clocks.equationOfTimeMin}분)</span></div>
    <div>절입 ${esc(c.jie.prev.name)} ${esc(c.jie.prev.kst)} → ${esc(c.jie.next.name)} ${esc(c.jie.next.kst)} <span>(KST)</span></div>`;
  $('#notes').innerHTML = c.notes.map((n) => `<li>${esc(n)}</li>`).join('');
  $('#candidates').innerHTML = c.candidates.map(renderCandidate).join('');
  document.querySelectorAll('.cand').forEach((el) =>
    el.addEventListener('click', () => {
      state.candidateId = el.dataset.id;
      document.querySelectorAll('.cand').forEach((x) => x.classList.toggle('selected', x.dataset.id === state.candidateId));
      el.querySelector('input').checked = true;
      $('#context-error').textContent = '';
    }),
  );
  renderDaeun();
}

function renderCandidate(cand) {
  const multi = state.chart.candidates.length > 1;
  const opts = cand.options.map((o) => `${OPT_KO[o.timeMode]} · ${OPT_KO[o.ziRule]}`).join('<br>');
  const cols = POS.map(([k, lab]) => {
    const p = cand.pillars[k];
    if (!p) return `<div class="pillar"><div class="lab">${lab}</div><div class="ch">?<br>?</div><div class="ko">모름</div></div>`;
    const tgS = cand.tenGods.stems[k] ?? '';
    const tgB = cand.tenGods.branches[k] ?? '';
    const hid = (cand.hiddenStems[k] ?? []).map((h) => `<span class="e-${ELEMENT[h.stem]}">${h.stem}</span>`).join('');
    return `<div class="pillar">
      <div class="lab">${lab}</div>
      <div class="tg">${esc(tgS)}</div>
      <div class="ch"><span class="e-${ELEMENT[p[0]]}">${p[0]}</span><br><span class="e-${ELEMENT[p[1]]}">${p[1]}</span></div>
      <div class="tg">${esc(tgB)}</div>
      <div class="ko">${esc(cand.pillarsKo[k])}</div>
      <div class="hid">${hid}</div>
    </div>`;
  }).join('');
  const fe = cand.fiveElements.visible;
  const total = Object.values(fe).reduce((a, b) => a + b, 0) || 1;
  const bar = Object.entries(fe).map(([k, v]) => `<span class="b-${k}" style="width:${(v / total) * 100}%"></span>`).join('');
  const legend = Object.entries(fe).map(([k, v]) => `<span class="e-${k}">${k}${EKO[k]} ${v}</span>`).join('');
  const rel = cand.relations.map((r) => `${esc(r.kind)} ${esc(r.chars)}<span class="tag">${r.positions.map((p) => POS_KO[p]).join('')}</span>`).join(' · ') || '없음';
  const sinsal = cand.sinsal.map((s) => `${esc(s.name)}<span class="tag">${esc(s.source)}</span>`).filter((v, i, a) => a.indexOf(v) === i).join(' · ') || '없음';
  const alt = cand.hourAlternatives ? `<dt>시각 ±1시간 대안</dt><dd>${cand.hourAlternatives.map((a) => `${esc(a.clock)} → ${esc(a.hour)}`).join(' · ')}</dd>` : '';
  return `<article class="cand ${cand.id === state.candidateId ? 'selected' : ''}" data-id="${cand.id}">
    <header>
      <label class="seg">${multi ? `<input type="radio" name="cand" ${cand.id === state.candidateId ? 'checked' : ''}/>` : '<input type="radio" checked hidden/>'} <b>${multi ? `후보 ${cand.id.slice(1)}` : '원국'}</b></label>
      <span class="opts">${opts}<br>기준 시각 ${esc(cand.pillarClock)}</span>
    </header>
    <div class="pillars">${cols}</div>
    <div class="bar">${bar}</div><div class="legend">${legend}</div>
    <dl class="facts">
      <dt>강약 후보</dt><dd>${esc(cand.strength.leaning)} (지지 비율 ${cand.strength.ratio}, 득령 ${cand.strength.deukryeong ? 'O' : 'X'} · 득지 ${cand.strength.deukji ? 'O' : 'X'})</dd>
      <dt>격국 후보</dt><dd>${cand.structureCandidates.map(esc).join(' / ')}</dd>
      <dt>계절·조후</dt><dd>${esc(cand.season.johuNote)}</dd>
      <dt>합충형파해</dt><dd>${rel}</dd>
      <dt>신살 · 공망</dt><dd>${sinsal} · 공망 ${cand.gongmang.join('')}</dd>
      ${alt}
    </dl>
  </article>`;
}

function renderDaeun() {
  const d = state.chart.daeun;
  const s = state.chart.seun;
  const rows = d.list.map((x) => `<tr class="${d.current && x.pillar === d.current.pillar ? 'now' : ''}"><td>${x.order}</td><td>${x.pillar} ${x.pillarKo}</td><td>${x.startAge}세</td><td>${x.startYear}–${x.endYear}</td></tr>`).join('');
  const seun = [s.current, ...s.upcoming].map((x, i) => `<tr class="${i === 0 ? 'now' : ''}"><td>${x.year}</td><td>${x.pillar} ${x.pillarKo}</td></tr>`).join('');
  $('#daeun').innerHTML = `
    <p class="hint">${esc(d.directionBasis)} · ${esc(d.calc)} · 시작 나이는 만 나이 기준(3일 = 1년 환산)</p>
    <div class="table-wrap"><table><thead><tr><th>#</th><th>대운</th><th>시작</th><th>기간</th></tr></thead><tbody>${rows}</tbody></table></div>
    <div class="table-wrap"><table><thead><tr><th>연도</th><th>세운(입춘 기준)</th></tr></thead><tbody>${seun}</tbody></table></div>`;
}

// ── 3 → 4: 해석 ──────────────────────────────────────────────────
function contextPayload() {
  const f = new FormData($('#context-form'));
  return {
    input: state.input,
    candidateId: state.candidateId,
    context: { job: f.get('job'), relationship: f.get('relationship'), events: f.get('events'), focus: f.get('focus') },
    tone: f.get('tone'),
  };
}

function requireCandidate() {
  if (!state.candidateId) {
    $('#context-error').textContent = '2단계에서 원국 후보를 하나 선택하세요(만세력 앱과 같은 쪽).';
    $('#step-chart').scrollIntoView({ behavior: 'smooth' });
    return false;
  }
  $('#context-error').textContent = '';
  return true;
}

async function onCopy() {
  if (!requireCandidate()) return;
  const res = await fetch('/api/prompt', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(contextPayload()) });
  const body = await res.json();
  if (!res.ok) return void ($('#context-error').textContent = body.error?.message ?? '실패');
  try {
    await navigator.clipboard.writeText(body.data.prompt);
    $('#context-error').textContent = '';
    $('#model-hint').textContent = `프롬프트를 복사했습니다(${body.data.prompt.length.toLocaleString()}자). claude.ai 새 대화에 붙여넣으세요.`;
  } catch {
    const w = window.open('', '_blank');
    if (w) w.document.body.innerText = body.data.prompt;
  }
}

async function onInterpret(e) {
  e.preventDefault();
  if (!requireCandidate()) return;
  const payload = contextPayload();
  const report = $('#report');
  report.innerHTML = '';
  $('#step-report').hidden = false;
  $('#btn-interpret').disabled = true;
  $('#btn-stop').hidden = false;
  state.abort = new AbortController();
  let structureDecision = '';
  try {
    for (const s of state.meta.sections) {
      const el = document.createElement('div');
      el.className = 'section';
      el.innerHTML = `<h3>${esc(s.title)} <span class="status">생성 중…</span></h3><div class="md cursor"></div>`;
      report.appendChild(el);
      if (s.id === state.meta.sections[0].id) el.scrollIntoView({ behavior: 'smooth' });
      const text = await streamSection({ ...payload, section: s.id, structureDecision }, el);
      if (s.id === 'structure') structureDecision = text;
    }
  } catch (err) {
    if (err.name !== 'AbortError') {
      const p = document.createElement('p');
      p.className = 'error';
      p.textContent = err.message;
      report.appendChild(p);
    }
  } finally {
    $('#btn-interpret').disabled = false;
    $('#btn-stop').hidden = true;
    state.abort = null;
  }
}

async function streamSection(body, el) {
  const md = el.querySelector('.md');
  const status = el.querySelector('.status');
  const res = await fetch('/api/interpret', {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), signal: state.abort.signal,
  });
  if (!res.ok) {
    const b = await res.json().catch(() => ({}));
    throw new Error(b.error?.message ?? `요청 실패 ${res.status}`);
  }
  const reader = res.body.getReader();
  const dec = new TextDecoder();
  let buf = '';
  let text = '';
  let lastRender = 0;
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buf += dec.decode(value, { stream: true });
    let i;
    while ((i = buf.indexOf('\n\n')) >= 0) {
      const raw = buf.slice(0, i);
      buf = buf.slice(i + 2);
      const ev = raw.match(/^event: (.+)$/m)?.[1];
      const data = JSON.parse(raw.match(/^data: (.+)$/m)?.[1] ?? '{}');
      if (ev === 'delta') {
        text += data.text;
        if (Date.now() - lastRender > 80) {
          md.innerHTML = renderMarkdown(text);
          lastRender = Date.now();
        }
      } else if (ev === 'done') {
        md.innerHTML = renderMarkdown(text);
        md.classList.remove('cursor');
        const u = data.usage;
        status.textContent = `완료 · ${data.model} · 입력 ${u.input + u.cacheRead + u.cacheWrite} / 출력 ${u.output} 토큰${u.cacheRead ? ` (캐시 ${u.cacheRead})` : ''}${data.stopReason === 'max_tokens' ? ' · 길이 제한으로 잘림' : ''}`;
        if (data.warnings.length) {
          const w = document.createElement('div');
          w.className = 'warnings';
          w.innerHTML = `<b>출력 검증 경고</b> — 엔진 결과와 맞지 않는 간지가 있습니다. 해당 문장은 신뢰하지 마세요.<br>${data.warnings.map((x) => esc(x.text)).join('<br>')}`;
          el.appendChild(w);
        }
      } else if (ev === 'error') {
        md.classList.remove('cursor');
        status.textContent = '실패';
        throw new Error(data.message);
      }
    }
  }
  return text;
}

// ── 최소 마크다운 렌더러(HTML 이스케이프 후 변환) ────────────────────
function inline(s) {
  return esc(s)
    .replace(/\*\*(.+?)\*\*/g, '<b>$1</b>')
    .replace(/`([^`]+)`/g, '<code>$1</code>');
}
function renderMarkdown(src) {
  const lines = src.split('\n');
  const out = [];
  let list = false;
  let table = null;
  const flushList = () => { if (list) { out.push('</ul>'); list = false; } };
  const flushTable = () => {
    if (!table) return;
    const rows = table.filter((r) => !/^\s*\|?\s*:?-{2,}/.test(r));
    const cells = (r) => r.trim().replace(/^\||\|$/g, '').split('|').map((c) => inline(c.trim()));
    const [head, ...body] = rows;
    out.push(`<div class="table-wrap"><table><thead><tr>${cells(head).map((c) => `<th>${c}</th>`).join('')}</tr></thead><tbody>${body.map((r) => `<tr>${cells(r).map((c) => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`);
    table = null;
  };
  for (const line of lines) {
    if (/^\s*\|/.test(line)) { flushList(); (table ??= []).push(line); continue; }
    flushTable();
    let m;
    if ((m = line.match(/^(#{1,4})\s+(.*)/))) { flushList(); const lvl = Math.min(4, Math.max(3, m[1].length)); out.push(`<h${lvl}>${inline(m[2])}</h${lvl}>`); }
    else if ((m = line.match(/^\s*(?:[-*]|\d+\.)\s+(.*)/))) { if (!list) { out.push('<ul>'); list = true; } out.push(`<li>${inline(m[1])}</li>`); }
    else if (line.trim() === '') { flushList(); }
    else if (/^-{3,}$/.test(line.trim())) { flushList(); out.push('<hr>'); }
    else { flushList(); out.push(`<p>${inline(line)}</p>`); }
  }
  flushList();
  flushTable();
  return out.join('');
}

init();
