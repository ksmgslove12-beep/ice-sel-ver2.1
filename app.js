/* 인천형 SEL 아카이브 – 앱 로직 (의존성 없음)
   탭: 인천형 SEL · 수업 설계 · 가정 연계 · 자료실 · 관련사이트 */
(function () {
  'use strict';
  const S = window.SEL;
  const MAP = window.SEL_MAP || [];
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const app = $('#app');
  const EDUI_SEL = S.eduiSel || 'https://edu-i.ice.go.kr/index.do?link=sel_adv';
  const CUR = window.SEL_CUR || { levels: [], comps: [], skills: [], stds: [], topics: [] };
  const CUR_PDF = S.curPdf || ''; // 비어 있으면 PDF 버튼·쪽 링크 없이 목차만 보여 줌

  /* 자료실 = 에듀아이에서 볼 수 있는 자료 */
  const EDUI_MATS = S.materials.filter((m) => m.path);
  const SEL_LV = S.levels;

  /* ── storage (실패해도 동작) ── */
  const store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* ignore */ } }
  };
  let basket = store.get('sel.basket', []);
  let planTitle = store.get('sel.planTitle', '우리 학년 사회정서학습 연계 계획');

  const toast = (msg) => {
    const t = $('#toast'); t.textContent = msg; t.classList.add('show');
    clearTimeout(toast._t); toast._t = setTimeout(() => t.classList.remove('show'), 1800);
  };

  /* ── icons ── */
  const I = {
    arrow: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>',
    ext: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/></svg>',
    search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>',
    book: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z"/><path d="M4 19V5M8 7h7"/></svg>',
    pencil: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16z"/><path d="m13 7 4 4"/></svg>',
    home: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M3 11 12 4l9 7"/><path d="M5 10v10h14V10"/><path d="M10 20v-5h4v5"/></svg>',
    heart: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.5-7 10-7 10z"/></svg>',
    file: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M14 3H6a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8z"/><path d="M14 3v5h5M9 13h6M9 17h6"/></svg>',
    globe: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/></svg>'
  };

  $('#menuBtn').addEventListener('click', () => { const o = $('#nav').classList.toggle('open'); $('#menuBtn').setAttribute('aria-expanded', o); });

  /* ── 프레임워크 그림 (SVG) ──
     mode: 'link' = 각 부분이 #/about?f=… 로 이동 (홈) / 'interactive' = 누르면 오른쪽 설명이 바뀜 (인천형 SEL)
     부분 키: human · self · together · listen · c0~c4(역량) · p0~p3(4P) · s0~s4(삶의 현장) */
  const COMP_COLS = ['#f2a21b', '#79b62a', '#1e8fd5', '#4fb3c8', '#8a8dd0'];
  const SPACE_COLS = ['#5f9a1c', '#e08a00', '#11938a', '#1e6fc4', '#5b6474'];
  const SPACE_ANG = [-90, 198, -18, 54, 126]; // 교실·학교(위) · 가정(왼쪽) · 지역사회(오른쪽) · 세계(오른쪽 아래) · AI(왼쪽 아래) – 리플렛 배치
  const FP_ANG = [-60, 48, 132, -120];
  function fwSVG(mode) {
    const C = 260, rad = (d) => (d * Math.PI) / 180;
    const pt = (r, a) => [C + r * Math.cos(rad(a)), C + r * Math.sin(rad(a))].map((n) => +n.toFixed(2));
    const sector = (r0, r1, a0, a1) => {
      const L = a1 - a0 > 180 ? 1 : 0, [x1, y1] = pt(r1, a0), [x2, y2] = pt(r1, a1), [x3, y3] = pt(r0, a1), [x4, y4] = pt(r0, a0);
      return `M${x1} ${y1}A${r1} ${r1} 0 ${L} 1 ${x2} ${y2}L${x3} ${y3}A${r0} ${r0} 0 ${L} 0 ${x4} ${y4}Z`;
    };
    const part = (f, label, inner) => mode === 'link'
      ? `<a class="hit" href="#/about?f=${f}" aria-label="${esc(label)} 설명 보기"><title>${esc(label)}</title>${inner}</a>`
      : mode === 'interactive'
        ? `<g class="hit" data-f="${f}" tabindex="0" role="button" aria-label="${esc(label)}"><title>${esc(label)}</title>${inner}</g>`
        : `<g>${inner}</g>`;
    const label = (x, y, w, txt, fill, size = 12.5) =>
      `<rect class="bg" x="${x - w / 2}" y="${y - 12}" width="${w}" height="24" rx="12" fill="#fff" fill-opacity="0"/>` +
      `<text x="${x}" y="${y + 4.5}" text-anchor="middle" font-size="${size}" font-weight="800" fill="${fill}">${txt}</text>`;
    const id = mode === 'link' ? 'h' : 'a';
    let g = `<circle cx="${C}" cy="${C}" r="226" fill="none" stroke="#d9dde6" stroke-width="2" stroke-dasharray="4 7"/>`;
    // 5가지 삶의 현장
    S.spaces.forEach((s, i) => {
      const [x, y] = pt(226, SPACE_ANG[i]);
      const lines = s === '교실·학교' ? ['교실', '학교'] : s === '지역사회' ? ['지역', '사회'] : [s];
      const txt = lines.map((l, j) => `<text x="${x}" y="${y + 5 + (j - (lines.length - 1) / 2) * 15}" text-anchor="middle" font-size="13.5" font-weight="800" fill="${SPACE_COLS[i]}">${esc(l)}</text>`).join('');
      g += part('s' + i, `삶의 현장 · ${s}`, `<circle cx="${x}" cy="${y}" r="31" fill="#fff" stroke="${SPACE_COLS[i]}" stroke-width="3"/>${txt}`);
    });
    // 4P 고리
    g += `<circle cx="${C}" cy="${C}" r="190" fill="#ffecc9"/>`;
    FP_ANG.forEach((a, k) => {
      const [x, y] = pt(172, a), P = S.fourP[k];
      g += part('p' + k, `${P.k} ${P.t}`, label(x, y, 74, esc(P.t), '#b5473f'));
    });
    // 경청: 나를 향해(위) · 타인(타자)을 향해(아래)
    g += part('listen', '경청(나를 향한 경청)', label(C, C - 172, 74, '경청 · 나', '#c4504f', 12));
    g += part('listen', '경청(타인을 향한 경청)', label(C, C + 172, 84, '경청 · 타인', '#c4504f', 12));
    // 5대 사회정서역량
    S.competencies.forEach((c, i) => {
      const a0 = -162 + i * 72 + 1.2, a1 = a0 + 72 - 2.4, mid = (a0 + a1) / 2;
      const [tx, ty] = pt(126, mid);
      const lines = { '책임 있는 의사결정': ['책임 있는', '의사결정'], '사회적 인식': ['사회적', '인식'] }[c.name] || [c.name];
      const txt = lines.map((l, j) => `<text x="${tx}" y="${ty + 5 + (j - (lines.length - 1) / 2) * 17}" text-anchor="middle" font-size="15" font-weight="800" fill="#fff">${esc(l)}</text>`).join('');
      g += part('c' + i, c.name, `<path d="${sector(98, 154, a0, a1)}" fill="${COMP_COLS[i]}"/>${txt}`);
    });
    // 나다움(위) · 동행(아래) 고리
    g += `<path id="${id}Top" d="M${C - 79} ${C} A79 79 0 0 1 ${C + 79} ${C}" fill="none"/><path id="${id}Bot" d="M${C - 79} ${C} A79 79 0 0 0 ${C + 79} ${C}" fill="none"/>`;
    g += part('self', '나다움', `<path d="${sector(64, 94, 180.5, 359.5)}" fill="#fff"/><text font-size="14" font-weight="800" fill="#c4504f" letter-spacing="2" dy="5"><textPath href="#${id}Top" startOffset="50%" text-anchor="middle">나다움</textPath></text>`);
    g += part('together', '동행', `<path d="${sector(64, 94, 0.5, 179.5)}" fill="#fff"/><text font-size="14" font-weight="800" fill="#c4504f" letter-spacing="2" dy="5"><textPath href="#${id}Bot" startOffset="50%" text-anchor="middle">동행</textPath></text>`);
    // 순환 화살표
    g += `<path d="M${pt(86, 200).join(' ')}A86 86 0 0 1 ${pt(86, 222).join(' ')}" fill="none" stroke="#e8706f" stroke-width="2" stroke-linecap="round" marker-end="url(#${id}Ar)"/>`;
    g += `<path d="M${pt(86, 20).join(' ')}A86 86 0 0 1 ${pt(86, 42).join(' ')}" fill="none" stroke="#e8706f" stroke-width="2" stroke-linecap="round" marker-end="url(#${id}Ar)"/>`;
    // 인간다움
    g += part('human', '인간다움', `<circle cx="${C}" cy="${C}" r="62" fill="#e8706f"/><text x="${C}" y="${C + 2}" text-anchor="middle" font-size="21" font-weight="900" fill="#fff">인간다움</text><text x="${C}" y="${C + 22}" text-anchor="middle" font-size="11.5" font-weight="700" fill="#ffe3e2">애기애타(愛己愛他)</text>`);
    const defs = `<defs><marker id="${id}Ar" viewBox="0 0 10 10" refX="6" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path d="M0 0L10 5L0 10z" fill="#e8706f"/></marker></defs>`;
    return `<svg viewBox="0 0 520 520" role="${mode === 'link' ? 'group' : 'img'}" aria-label="인천형 사회정서학습 프레임워크: 가운데 인간다움, 나다움과 동행, 경청, 5대 사회정서역량, 4P 실천원리, 5가지 삶의 현장">${defs}${g}</svg>`;
  }

  /* 작은 프레임워크 표지(로고·파비콘): 가운데 인간다움(코랄) + 5대 역량 고리 */
  function miniMark() {
    const C = 16, rad = (d) => (d * Math.PI) / 180, p = (r, a) => `${(C + r * Math.cos(rad(a))).toFixed(2)} ${(C + r * Math.sin(rad(a))).toFixed(2)}`;
    let s = `<circle cx="16" cy="16" r="15.5" fill="#ffecc9"/>`;
    COMP_COLS.forEach((col, i) => {
      const a0 = -162 + i * 72 + 4, a1 = a0 + 64;
      s += `<path d="M${p(14, a0)}A14 14 0 0 1 ${p(14, a1)}L${p(9, a1)}A9 9 0 0 0 ${p(9, a0)}Z" fill="${col}"/>`;
    });
    return s + `<circle cx="16" cy="16" r="7.6" fill="#fff"/><circle cx="16" cy="16" r="5.6" fill="#e8706f"/>`;
  }
  (function brand() {
    const inner = miniMark();
    const mark = $('.brand-mark');
    if (mark) mark.innerHTML = `<title>인천형 사회정서학습 프레임워크(인간다움 · 5대 역량)를 줄인 표지</title>` + inner;
    const ic = document.querySelector('link[rel="icon"]');
    if (ic) ic.href = 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32">${inner}</svg>`);
  })();

  /* ── 라우터 ── */
  function route() {
    const h = location.hash.replace(/^#\/?/, '');
    const [name, qs] = h.split('?');
    const q = {}; (qs || '').split('&').filter(Boolean).forEach((p) => { const [k, v] = p.split('='); q[decodeURIComponent(k)] = decodeURIComponent(v || ''); });
    return { name: name || 'home', q };
  }
  const pages = {};
  function render() {
    const r = route();
    const name = pages[r.name] ? r.name : 'home';
    $$('#nav a').forEach((a) => a.classList.toggle('on', a.dataset.r === name));
    $('#nav').classList.remove('open');
    if (name === 'home') delete document.body.dataset.tab; else document.body.dataset.tab = name;
    pages[name](r.q);
    $('#basketFab').hidden = !basket.length;
    window.scrollTo(0, 0);
    app.focus({ preventScroll: true });
  }
  window.addEventListener('hashchange', render);

  /* 자료 카드 (에듀아이)
     자료마다 m.url(게시글 주소)을 넣으면 그 자료로 바로 열리고, 없으면 에듀아이 사회정서학습(SEL) 메뉴로 엽니다. */
  function matCard(m) {
    return `<article class="card mat">
      <div class="meta"><span class="tag">${m.year}</span><span class="tag blue">${esc(m.type)}</span>${m.ver ? `<span class="tag green">${esc(m.ver)}</span>` : ''}<span class="tag lv">${esc(m.lv.map((k) => (SEL_LV.find((l) => l.id === k) || { name: k }).name).join(' · '))}</span></div>
      <h3>${esc(m.title)}</h3>
      <p>${esc(m.desc)}</p>
      <div class="path"><b>위치</b><span>에듀아이 › ${esc(m.path)}</span></div>
      <div class="acts"><a class="file-btn dark" href="${esc(m.url || EDUI_SEL)}" target="_blank" rel="noopener">${I.ext}${m.url ? '에듀아이에서 이 자료 보기' : '에듀아이 SEL 자료실 열기'}</a></div>
    </article>`;
  }

  /* ═════════ 홈 ═════════ */
  pages.home = () => {
    const tabs = [
      { r: 'about', c: 't1', t: '인천형 SEL', d: '프레임워크, 5대 역량과 20가지 사회정서기술, 교육과정 성취기준' },
      { r: 'design', c: 't2', t: '수업 설계', d: '사회정서역량 또는 담당 교과의 성취기준에서 출발해 17차시 수업 설계' },
      { r: 'family', c: 't3', t: '가정 연계', d: '상황별로 건네는 질문과 공감의 말, 마음이음 소식지' },
      { r: 'cross', c: 't6', t: '범교과', d: '학교폭력 예방 · 마음건강 수업 자료와 연결되는 역량' },
      { r: 'library', c: 't4', t: '자료실', d: `에듀아이에 탑재된 인천형 SEL 자료 ${EDUI_MATS.length}종과 위치` },
      { r: 'sites', c: 't5', t: '관련사이트', d: '교육부와 다른 시·도 교육청의 사회정서교육 자료' }
    ];
    app.innerHTML = `
    <section class="hero">
      <div class="wrap">
        <div class="hero-text">
          <span class="eyebrow">인천형 사회정서학습 아카이브 · 학년별 17차시 이상</span>
          <h1><span class="c1">경청</span>에서<br><span class="c2">동행</span>으로,<br>함께 자라는 마음</h1>
          <p class="lead">나와 세상을 깊이 경청하여 나다움을 세우고, 열린 마음으로 타인과 동행하는 <span class="nw">인천형 사회정서학습.</span><br>수업 설계부터 가정 연계, 자료까지 한곳에서 찾아보세요.</p>
          <div class="cta">
            <a class="btn primary" href="#/design">수업 설계 시작하기 ${I.arrow}</a>
            <a class="btn ghost" href="#/about">인천형 사회정서학습 알아보기</a>
          </div>
        </div>
        <figure class="hero-fw">
          <div class="fw fw-link">${fwSVG('link')}</div>
          <figcaption>그림의 각 부분을 누르면 그 부분의 설명으로 이동합니다.</figcaption>
        </figure>
      </div>
    </section>

    <section class="vision">
      <div class="wrap">
        <span class="v-k">비전</span>
        <p>읽걷쓰로 삶을 주도하여 행복한 개인과 공동체를 만드는 <strong>애기애타(愛己愛他) 시민</strong></p>
        <span class="v-sub">핵심가치 &nbsp;경청(傾聽) · 외로움 관리 · 동행(同行)</span>
      </div>
    </section>

    <section class="section tight">
      <div class="wrap">
        <dl class="figures">${S.stats.map((s) => `<div><dt>${esc(s.l)}</dt><dd>${esc(s.n)}</dd></div>`).join('')}</dl>
      </div>
    </section>

    <section class="section alt">
      <div class="wrap">
        <div class="sec-head"><span class="eyebrow">바로 가기</span><h2>무엇을 찾고 계신가요?</h2></div>
        <nav class="index" aria-label="바로 가기">
          ${tabs.map((t, i) => `<a href="#/${t.r}" style="--ic:var(--${t.c})"><span class="no">${String(i + 1).padStart(2, '0')}</span><b>${t.t}</b><span class="d">${esc(t.d)}</span><span class="ar">${I.arrow}</span></a>`).join('')}
        </nav>
      </div>
    </section>

    <section class="section">
      <div class="wrap">
        <div class="sec-head"><span class="eyebrow">정책 로드맵</span><h2>인성에서 진로로, 그리고 세계로</h2>
          <p class="lead">해마다 연계 영역을 넓혀 온 인천 사회정서학습의 흐름입니다. 자료실의 v1~v3 수업 자료가 이 흐름을 따라 만들어졌습니다.</p></div>
        <ol class="roadmap">
          <li><span class="y">2023 – 2024 · v1·v2</span><b>인성·시민성 교육 연계</b><p>수업 레시피, 수업 길잡이(교육과정 연계)</p></li>
          <li><span class="y">2025 · v3</span><b>진로·진학·직업교육 연계</b><p>수업 나침반 4종, 초5 학교자율시간 과목</p></li>
          <li class="now"><span class="y">2026</span><b>세계시민교육 연계</b><p>인천 SEL 교육과정 개발, 가이드북, 가정 연계 프로그램</p></li>
        </ol>
      </div>
    </section>`;
  };

  /* ═════════ 인천형 SEL ═════════ */
  const CKEY = ['SA', 'SM', 'SO', 'RS', 'DM'];
  const skillsOf = (i) => CUR.skills.filter((s) => s.comp === CKEY[i]);
  const ABOUT_VIEWS = [
    { v: '', n: '개요 · 프레임워크' },
    { v: 'skills', n: '5대 역량 · 20가지 기술 한눈에' },
    { v: 'cur', n: '교육과정 · 성취기준' }
  ];

  /* 역량 설명 – 도움자료 [표5] 내용 + [표6] 목표 (수업 설계 앱과 같은 문장) */
  function compText(i, cls = 'fw-d') {
    const c = S.competencies[i], d = CUR.comps.find((x) => x.k === CKEY[i]) || {};
    return `<p class="${cls}">${esc(d.desc || c.def)}</p>${d.goal || c.goal ? `<p class="comp-goal"><b>목표</b>${esc(d.goal || c.goal)}</p>` : ''}`;
  }

  /* 프레임워크 오른쪽 설명 */
  function fwDetail(f) {
    const back = `<button class="fw-back" data-f="">← 전체 구조 보기</button>`;
    const compBtns = (arr) => `<div class="fw-links">${arr.map((i) => `<button data-f="c${i}" style="--sw:${COMP_COLS[i]}"><span class="dot"></span>${esc(S.competencies[i].name)}</button>`).join('')}</div>`;
    const K = S.core;
    if (!f) {
      const rows = [
        ['human', '인간다움', '애기애타(愛己愛他) – 지향하는 모습'],
        ['self', '나다움 · 동행', '경청이 맺는 두 열매'],
        ['listen', '경청', '나를 향한 경청과 타인을 향한 경청'],
        ['c0', '5대 사회정서역량', '20가지 인천형 사회정서기술'],
        ['p0', '실천원리 4P', '관찰 → 질문 → 탐구 → 행동'],
        ['s0', '5가지 삶의 현장', S.spaces.join(' · ')]
      ];
      return `<span class="fw-k">가운데에서 바깥으로</span><h3>인천형 사회정서학습의 구조</h3>
        <ol class="fw-layers">${rows.map(([k, t, d], i) => `<li><button data-f="${k}"><span class="n">${i + 1}</span><span><b>${t}</b><small>${esc(d)}</small></span><span class="ar">›</span></button></li>`).join('')}</ol>
        <p class="muted small" style="margin-top:14px">왼쪽 그림에서 원하는 부분을 눌러도 됩니다.</p>`;
    }
    if (f === 'human') {
      const h = K.human;
      return back + `<span class="fw-k">가운데 · 지향</span><h3>${h.t} <small>${esc(h.sub)}</small></h3><p class="fw-d">${esc(h.d)}</p>
        <ul class="fw-list">${h.more.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>
        <p class="fw-next">더 보기 <button data-f="self">나다움</button><button data-f="together">동행</button><button data-f="listen">경청</button></p>`;
    }
    if (f === 'self' || f === 'together') {
      const h = K[f], other = f === 'self' ? 'together' : 'self';
      return back + `<span class="fw-k">인간다움을 감싸는 고리</span><h3>${h.t} <small>${esc(h.sub)}</small></h3><p class="fw-d">${esc(h.d)}</p>
        <p class="fw-sub">주로 이어지는 역량 <span class="muted">(책임 있는 의사결정은 나다움과 동행 모두에 이어집니다)</span></p>${compBtns(h.comps.concat(4))}
        <p class="fw-next">함께 보기 <button data-f="${other}">${K[other].t}</button><button data-f="human">인간다움</button></p>`;
    }
    if (f === 'listen') {
      const h = K.listen;
      return back + `<span class="fw-k">출발점</span><h3>${h.t} <small>${esc(h.sub)}</small></h3><p class="fw-d">${esc(h.d)}</p>
        ${h.layers.map((l) => `<div class="fw-box"><b>${esc(l.t)}</b><p>${esc(l.d)}</p>${compBtns(l.comps)}</div>`).join('')}
        <p class="fw-next">경청의 결과 <button data-f="self">나다움</button><button data-f="together">동행</button></p>`;
    }
    let m;
    if ((m = f.match(/^c(\d)$/))) {
      const i = +m[1], c = S.competencies[i], sk = skillsOf(i);
      const n = MAP.filter((r) => r.m[i] === '1').length;
      return back + `<span class="fw-k" style="color:${COMP_COLS[i]}">사회정서역량 ${i + 1} / 5 · ${esc(c.to)}</span><h3>${esc(c.name)}</h3>${compText(i)}
        <ul class="fw-skills" style="--sw:${COMP_COLS[i]}">${(sk.length ? sk : c.skills.map((s) => ({ name: s }))).map((s) => `<li><b>${esc(s.name)}</b>${s.desc ? `<span>${esc(s.desc)}</span>` : ''}</li>`).join('')}</ul>
        <div class="fw-acts"><a class="btn sm ghost" href="#/about?v=cur&c=${i}">학교급별 기술·성취기준</a><a class="btn sm ghost" href="#/design?t=map&c=${i}">연결된 교과 성취기준 ${n}개</a></div>
        <p class="fw-next">${S.competencies.map((x, j) => j === i ? '' : `<button data-f="c${j}">${esc(x.name)}</button>`).join('')}</p>`;
    }
    if ((m = f.match(/^p(\d)$/))) {
      const k = +m[1], P = S.fourP[k];
      return back + `<span class="fw-k">실천원리 · 읽걷쓰 4P</span><h3>${P.k} ${esc(P.t)} ${P.en ? `<small lang="en">${P.en}</small>` : ''}</h3><p class="fw-d">${esc(P.more)}</p>
        <ol class="fw-steps">${S.fourP.map((x, j) => `<li class="${j === k ? 'on' : ''}"><button data-f="p${j}"><span>${x.k}</span><b>${esc(x.t)}</b>${x.en ? `<small lang="en">${x.en}</small>` : ''}</button></li>`).join('')}</ol>
        <p class="muted small" style="margin-top:12px">읽걷쓰 4P는 인천광역시교육청이 읽걷쓰(읽기·걷기·쓰기) 교육에서 학생 주도 학습을 설계하기 위해 세운 역량 체계로, 관찰(Phenomenon) → 질문(Problem) → 탐구(Project) → 행동(Practice)의 과정입니다.</p>`;
    }
    if ((m = f.match(/^s(\d)$/))) {
      const k = +m[1], sp = S.spaceInfo[k];
      const more = k === 1 ? `<p class="fw-acts"><a class="btn sm ghost" href="#/family">가정 연계 · 학부모 사회정서기술</a></p>` : k === 2 ? `<p class="fw-acts"><a class="btn sm ghost" href="#/about?v=cur&p=link">지역사회 연계 프로그램 예시</a></p>` : '';
      return back + `<span class="fw-k">5가지 삶의 현장 (공간)</span><h3 style="color:${SPACE_COLS[k]}">${esc(sp.t)}</h3><p class="fw-d">${esc(sp.d)}</p>${more}
        <div class="fw-spaces">${S.spaceInfo.map((x, j) => `<button data-f="s${j}" class="${j === k ? 'on' : ''}" style="--sc:${SPACE_COLS[j]}">${esc(x.t)}</button>`).join('')}</div>`;
    }
    return fwDetail('');
  }

  function aboutOverview(q) {
    return `
    <section class="section tight"><div class="wrap">
      <div class="concept">
        <div><span class="k" style="color:#b77400">시작</span><b>외로움</b><p>코로나19 이후 깊어진 고립과 단절, 그 속에서 커진 학생들의 외로움에 주목하는 데서 출발합니다.</p></div>
        <div><span class="k" style="color:var(--coral-ink)">경청 → 나다움</span><b>나를 향한 경청</b><p>내면의 감정·생각·가치관을 들여다보고 조율하며 나다움을 세웁니다.</p></div>
        <div><span class="k" style="color:var(--c-so)">경청 → 동행</span><b>타인을 향한 경청</b><p>함께 읽고, 걷고, 쓰며 공동체 안에서 삶의 의미를 함께 만듭니다.</p></div>
        <div class="on"><span class="k">지향</span><b>인간다움</b><p>나를 사랑하고 남을 사랑하는 애기애타의 시민으로 자랍니다.</p></div>
      </div>
    </div></section>

    <section class="section alt" id="framework"><div class="wrap">
      <div class="sec-head"><span class="eyebrow">프레임워크</span><h2>가운데의 ‘인간다움’에서 바깥으로 읽어요</h2>
        <p class="lead">가운데의 <b>인간다움(애기애타)</b>이 인천형 사회정서학습이 지향하는 모습입니다. 그 둘레에서 나를 향한 경청은 <b>나다움</b>으로, 타인을 향한 경청은 <b>동행</b>으로 이어지고, 이를 위해 <b>5대 사회정서역량</b>을 기릅니다. 바깥의 <b>4P 실천원리</b>와 <b>5가지 삶의 현장</b>이 배움의 맥락이 됩니다. 그림의 각 부분을 눌러 보세요.</p></div>
      <div class="fw-grid">
        <div class="fw" id="fw">${fwSVG('interactive')}</div>
        <div class="fw-detail" id="fwDetail" aria-live="polite"></div>
      </div>
      <p class="note" style="margin-top:24px">5대 역량은 CASEL의 사회정서학습을 기반으로 하며, AI 시대에 요구되는 사회정서역량, 공동체 가치를 지향하는 변혁적 역량, 마음 건강을 더해 현장 활용성을 높였습니다.</p>
      <div class="transform">
        <h3>공동체 가치를 지향하는 변혁적 역량</h3>
        <p>변혁적 사회정서학습의 중요한 요소인 <b>정체성, 행위주체성, 소속감</b>을 바탕으로, 학생들이 자신의 정체성과 공동체의 관계를 이해하고, 다양한 배경을 가진 구성원과 협력하며, 공동체의 문제를 발견하고 해결하는 과정에 주도적으로 참여하도록 합니다.</p>
      </div>
    </div></section>

    <section class="section"><div class="wrap">
      <div class="sec-head"><span class="eyebrow">실천원리와 공간</span><h2>4P 실천원리와 5가지 삶의 현장</h2></div>
      <div class="two-sub">
        <div>
          <h3 class="sub-h">실천원리 · 읽걷쓰 4P <small>관찰에서 행동까지</small></h3>
          <ol class="fourp">${S.fourP.map((p, k) => `<li><a href="#/about?f=p${k}"><span>${p.k}${p.en ? ` · <i lang="en">${p.en}</i>` : ''}</span><b>${esc(p.t)}</b><p>${esc(p.d)}</p></a></li>`).join('')}</ol>
        </div>
        <div>
          <h3 class="sub-h">5가지 삶의 현장 <small>배움이 일어나는 공간</small></h3>
          <ul class="spaces">${S.spaceInfo.map((s, k) => `<li><a href="#/about?f=s${k}" style="--sc:${SPACE_COLS[k]}"><b>${esc(s.t)}</b><span>${esc(s.d)}</span></a></li>`).join('')}</ul>
        </div>
      </div>
    </div></section>

    <section class="section alt"><div class="wrap">
      <div class="sec-head"><span class="eyebrow">추진 실적</span><h2>2022년부터 걸어온 길</h2></div>
      <div class="timeline">${S.timeline.map((t, i) => `<div class="tl-item ${i === S.timeline.length - 1 ? 'now' : ''}"><span class="y">${t.y}</span><div><b>${esc(t.t)}</b><p>${esc(t.d)}</p></div></div>`).join('')}</div>
    </div></section>

    <section class="section"><div class="wrap">
      <div class="sec-head"><span class="eyebrow">2026 추진과제</span><h2>더 깊게, 더 넓게, 더 단단하게, 더 지속되게</h2>
        <p class="lead">핵심가치: 경청(傾聽) · 외로움 관리 · 동행(同行)</p></div>
      <div class="tasks">${S.tasks.map((t) => `<div><span class="n">${t.n}</span><b>${esc(t.t)}</b><span class="s">${esc(t.s)}</span><ul>${t.items.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div>`).join('')}</div>
      <p class="note" style="margin-top:20px">참고 · 교육부 <b>한국형 사회정서교육</b>은 자기인식·관리, 소통·협력, 책임, 마음돌봄의 4대 역량을 제시합니다. 인천형은 CASEL 5대 역량을 기반으로 하며, 두 체계의 자료를 함께 활용할 수 있습니다.</p>
    </div></section>`;
  }

  function aboutSkills() {
    return `
    <section class="section tight"><div class="wrap">
      <div class="sec-head"><span class="eyebrow">한눈에 보기</span><h2>5대 사회정서역량과 20가지 사회정서기술</h2>
        <p class="lead">역량마다 네 가지 인천형 사회정서기술이 있고, 그중 하나는 AI·디지털 환경에서 필요한 기술입니다. 기술 이름을 누르면 학교급별 기술과 성취기준을 볼 수 있습니다.</p>
        <p class="muted small" style="margin-top:6px">역량의 내용과 목표는 교육과정 도움자료 [표5](16쪽)·[표6](18쪽)의 문장으로, 수업 설계 화면과 같습니다.</p></div>
      <div class="skill-board">
        ${S.competencies.map((c, i) => `<section style="--sw:${COMP_COLS[i]}">
          <header><span class="no">역량 ${i + 1}</span><h3>${esc(c.name)}</h3><span class="to">${esc(c.to)}</span></header>
          ${compText(i, 'def')}
          <ol>${(skillsOf(i).length ? skillsOf(i) : c.skills.map((s) => ({ name: s }))).map((s, j) => `<li><a href="#/about?v=cur&c=${i}${s.id ? '&s=' + s.id : ''}"><span class="k">${i + 1}-${j + 1}</span><b>${esc(s.name)}</b>${s.desc ? `<span class="d">${esc(s.desc)}</span>` : ''}</a></li>`).join('')}</ol>
        </section>`).join('')}
      </div>
    </div></section>`;
  }

  /* ── 인천형 SEL › 교육과정 · 성취기준 (curriculum-data.js = 교육과정 도움자료 DB) ── */
  const CUR_PARTS = [
    { p: 'skill', n: '사회정서기술', pg: '22~28쪽' },
    { p: 'content', n: '내용 체계', pg: '29~33쪽' },
    { p: 'std', n: '성취기준', pg: '34~38쪽' },
    { p: 'teach', n: '교수·학습 및 평가', pg: '39~41 · 46쪽' },
    { p: 'link', n: '가정·지역사회 연계', pg: '42~53쪽' }
  ];
  const curState = { b: '', c: '', s: '', p: 'skill' };
  const compIdx = (k) => CKEY.indexOf(k);
  const compPill = (k) => { const i = compIdx(k); return i < 0 ? '' : `<span class="pill p${i}">${esc(S.competencies[i].name)}</span>`; };
  const bandName = (k) => { const l = CUR.levels.find((x) => x.k === k); return l ? l.short : '공통'; };

  function aboutCur() {
    const ch = [
      ['학교급별 주요 사회정서기술', 19], ['학교급(학년군)별 사회정서기술', 22], ['내용 체계표', 29],
      ['학교급(학년군)별 성취기준', 34], ['교수·학습 및 평가', 39], ['가정-지역사회 연계', 42]
    ];
    return `
    <section class="section tight"><div class="wrap">
      <div class="cur-doc">
        <div>
          <span class="eyebrow">2026 교육과정 도움자료</span>
          <h2>인천형 사회정서학습 교육과정 도움자료</h2>
          <p class="lead">학교 교육과정에 사회정서학습을 편성·운영할 때 참고하는 자료입니다. 학교급(학년군)별 사회정서기술, 내용 체계, 성취기준, 교수·학습 및 평가, 가정·지역사회 연계를 아래에서 바로 볼 수 있습니다.</p>
          ${CUR_PDF
            ? `<p style="margin-top:18px;display:flex;gap:8px;flex-wrap:wrap"><a class="btn primary" href="${esc(CUR_PDF)}" data-file="${esc(CUR_PDF)}" target="_blank" rel="noopener">${I.file} 도움자료 PDF 열기</a></p>`
            : ''}
          ${CUR.dirs && CUR.dirs.length ? `<details class="dirs"><summary>도움자료의 개발 방향 ${CUR.dirs.length}가지 <small>17쪽</small></summary><ol>${CUR.dirs.map((d) => `<li>${esc(d)}</li>`).join('')}</ol></details>` : ''}
        </div>
        <ol class="toc">${ch.map(([t, p]) => CUR_PDF
          ? `<li><a href="${esc(CUR_PDF)}#page=${p}" data-file="${esc(CUR_PDF)}" data-page="${p}" target="_blank" rel="noopener"><span>${esc(t)}</span><i>${p}쪽</i></a></li>`
          : `<li><span class="toc-i"><span>${esc(t)}</span><i>${p}쪽</i></span></li>`).join('')}</ol>
      </div>

      <nav class="cur-parts" id="curParts" aria-label="교육과정 내용"></nav>
      <div class="cur-filter" id="curFilter"></div>
      <div id="curBody"></div>
      <p class="note" style="margin-top:28px">출처: ${esc(CUR.src || '2026 인천형 사회정서학습 교육과정 도움자료')}. 도움자료 DB(엑셀)의 내용을 그대로 옮겼습니다.</p>
    </div></section>`;
  }

  /* 사회정서기술: 역량 × 주요 기술 × 학교급 */
  function curSkill(showB, showC) {
    const rows = showC.map((i) => skillsOf(i).map((s, j) => `<tr class="${curState.s === s.id ? 'hl' : ''}" id="sk-${s.id}">
        ${j === 0 ? `<th rowspan="${skillsOf(i).length}" class="cmp" style="--sw:${COMP_COLS[i]}">${esc(S.competencies[i].name)}</th>` : ''}
        <th class="sk">${esc(s.name)}</th>
        ${showB.map((l) => `<td><ul>${CUR.topics.filter((t) => t.sk === s.id && t.b === l.k).map((t) => `<li>${esc(t.name)}</li>`).join('')}</ul></td>`).join('')}</tr>`).join('')).join('');
    return `<h3 class="sub-h">학교급(학년군)별 사회정서기술 <small>주요 기술 20가지가 학년이 올라가며 깊어지는 모습</small></h3>
      <div class="tbl-wrap"><table class="cur-tbl ${showB.length === 1 ? 'one' : ''}">
        <thead><tr><th>역량</th><th>주요 기술</th>${showB.map((l) => `<th>${esc(l.lvl)}<small>${esc(l.band)}</small></th>`).join('')}</tr></thead>
        <tbody>${rows}</tbody></table></div>`;
  }

  /* 내용 체계: 핵심 아이디어 + 지식·이해 / 과정·기능 / 가치·태도 */
  function curContent(showB, showC) {
    const G = [['K', '지식·이해'], ['P', '과정·기능'], ['V', '가치·태도']];
    const rows = showC.map((i) => {
      const d = CUR.comps.find((x) => x.k === CKEY[i]) || { ideas: [] };
      return `<tr class="idea"><th rowspan="4" class="cmp" style="--sw:${COMP_COLS[i]}">${esc(S.competencies[i].name)}</th>
          <th class="sk">핵심 아이디어</th><td colspan="${showB.length}"><ol class="ideas">${d.ideas.map((x) => `<li>${esc(x)}</li>`).join('')}</ol></td></tr>` +
        G.map(([g, n]) => `<tr><th class="sk g-${g}">${n}</th>${showB.map((l) => `<td><ul>${CUR.content.filter((x) => x.comp === CKEY[i] && x.b === l.k && x.g === g).map((x) => `<li>${esc(x.t)}</li>`).join('')}</ul></td>`).join('')}</tr>`).join('');
    }).join('');
    return `<h3 class="sub-h">내용 체계표 <small>핵심 아이디어는 학교급 공통 · 내용 요소는 학교급(학년군)별</small></h3>
      <div class="tbl-wrap"><table class="cur-tbl content-tbl ${showB.length === 1 ? 'one' : ''}">
        <thead><tr><th>역량</th><th>구분</th>${showB.map((l) => `<th>${esc(l.lvl)}<small>${esc(l.band)}</small></th>`).join('')}</tr></thead>
        <tbody>${rows}</tbody></table></div>`;
  }

  /* 성취기준 */
  function curStd(showB) {
    const stds = CUR.stds.filter((s) => (!curState.b || s.b === curState.b) && (curState.c === '' || s.comp === CKEY[+curState.c]));
    return `<h3 class="sub-h">학교급(학년군)별 성취기준 <small>${stds.length}개 · [6정서02-01] → 6: 학년(군), 02: 역량 번호, 01: 순서</small></h3>
      ${showB.map((l) => { const list = stds.filter((s) => s.b === l.k); return list.length ? `<div class="std-group"><h4>${esc(l.lvl)} ${esc(l.band)}</h4>
        ${list.map((s) => `<div class="cur-std"><span class="code">[${esc(s.c)}]</span>${compPill(s.comp)}<p>${esc(s.t)}</p></div>`).join('')}</div>` : ''; }).join('')}`;
  }

  /* 교수·학습 및 평가 (학교급 공통) + 교사 지도 기술(부록1) */
  function curTeach() {
    const col = (g) => {
      const items = CUR.teach.filter((x) => x.g === g);
      const heads = [...new Set(items.map((x) => x.h))];
      return `<div class="teach-col"><h3>${esc(g)}</h3>${heads.map((h) => `<h4>${esc(h)}</h4><ul>${items.filter((x) => x.h === h).map((x) => `<li><span class="k">${esc(x.k)}</span>${esc(x.t)}</li>`).join('')}</ul>`).join('')}</div>`;
    };
    const tch = CUR.teacher || [];
    const areas = [...new Set(tch.map((x) => x.g + '|' + x.area))];
    return `<h3 class="sub-h">교수·학습 및 평가 <small>학교급 공통 · 39~41쪽</small></h3>
      <div class="teach-grid">${col('교수·학습')}${col('평가')}</div>
      ${tch.length ? `<h3 class="sub-h" style="margin-top:40px">교사 지도 기술과 운영·평가 시 유의사항 <small>부록1 · 46쪽</small></h3>
      <div class="tch-grid">${areas.map((ga) => { const [g, area] = ga.split('|'); const list = tch.filter((x) => x.g === g && x.area === area); const rule = g.includes('실무'); return `<section class="${rule ? 'rule' : ''}">
        <h4>${rule ? '교사 실무 원칙 <small>운영 및 평가 시 유의사항</small>' : esc(area)}</h4>
        <ol>${list.map((x) => `<li><b>${esc(x.name)}</b><span>${esc(x.t)}</span></li>`).join('')}</ol>
        ${list[0].src ? `<p class="src">출처: ${esc(list[0].src)}</p>` : ''}</section>`; }).join('')}</div>` : ''}`;
  }

  /* 가정·지역사회 연계 – 부록2~5 */
  function parentSkills(bandKey, compFilter) {
    const comp = (k) => compFilter === '' || compFilter == null || k === CKEY[+compFilter];
    const list = CUR.family.filter((x) => x.b === bandKey && comp(x.comp));
    if (!list.length) return '';
    const ks = CKEY.filter((k) => list.some((x) => x.comp === k));
    return `<div class="par-list">${ks.map((k) => `<div>${compPill(k)}<ul>${list.filter((x) => x.comp === k).map((x) => `<li>${esc(x.t)}</li>`).join('')}</ul></div>`).join('')}</div>`;
  }
  function communityHTML(showB, compFilter) {
    const keys = showB.map((l) => l.k).concat(curState.b ? [] : ['']);
    const progs = [];
    CUR.community.forEach((x) => { if (!keys.includes(x.b)) return; let p = progs.find((y) => y.prog === x.prog && y.b === x.b); if (!p) progs.push((p = { b: x.b, prog: x.prog, comps: x.comps, steps: [] })); p.steps.push(x); });
    const fit = progs.filter((p) => compFilter === '' || p.steps.some((s) => s.comps.includes(CKEY[+compFilter])));
    return fit.map((p) => `<article class="prog">
        <header><span class="tag">${p.b ? esc(bandName(p.b)) : '봉사·인턴십 (학교급 공통)'}</span><h4>${esc(p.prog)}</h4><div>${[...new Set(p.steps.flatMap((s) => s.comps))].map(compPill).join('')}</div></header>
        <ol>${['현상-관찰', '문제-질문', '과업-탐구', '실천-행동'].map((st) => { const ss = p.steps.filter((s) => s.p === st); return ss.length ? `<li><span class="p4">${esc(st.split('-')[1])}</span>${ss.map((s) => `<div><b>${esc(s.name)}</b><p>${esc(s.t)}</p></div>`).join('')}</li>` : ''; }).join('')}</ol>
      </article>`).join('') || '<div class="empty">조건에 맞는 프로그램이 없습니다.</div>';
  }
  function curLink(showB) {
    return `<h3 class="sub-h">가정 연계 · 학부모 사회정서기술 <small>부록2 공통(47쪽) · 부록3 학교급별(48~49쪽)</small></h3>
      <p class="muted small" style="margin:-6px 0 14px">자녀의 사회정서발달을 돕기 위해 보호자가 실천할 수 있는 기술입니다. 가정통신문에 그대로 옮겨 쓸 수 있습니다.</p>
      <div class="par-wrap">
        <section><h4>모든 학교급 공통</h4>${parentSkills('', curState.c)}</section>
        ${showB.map((l) => { const h = parentSkills(l.k, curState.c); return h ? `<section><h4>${esc(l.short)}</h4>${h}</section>` : ''; }).join('')}
      </div>
      <h3 class="sub-h" style="margin-top:40px">지역사회 연계 프로그램 예시 <small>읽걷쓰 4P 단계 · 부록4(50~52쪽) · 부록5(53쪽)</small></h3>
      <div class="progs">${communityHTML(showB, curState.c)}</div>`;
  }

  function renderCur() {
    const bands = CUR.levels, comps = S.competencies;
    const part = CUR_PARTS.find((x) => x.p === curState.p) || CUR_PARTS[0];
    $('#curParts').innerHTML = CUR_PARTS.map((x) => `<button class="${x === part ? 'on' : ''}" data-p="${x.p}" aria-pressed="${x === part}"><b>${esc(x.n)}</b><small>${esc(x.pg)}</small></button>`).join('');
    $('#curFilter').innerHTML = part.p === 'teach' ? '' : `
      <div class="seg-row" role="group" aria-label="학교급(학년군)"><span class="lbl">학교급</span>
        <button class="${!curState.b ? 'on' : ''}" data-b="">전체</button>${bands.map((l) => `<button class="${curState.b === l.k ? 'on' : ''}" data-b="${l.k}">${esc(l.short)}</button>`).join('')}</div>
      <div class="seg-row" role="group" aria-label="역량"><span class="lbl">역량</span>
        <button class="${curState.c === '' ? 'on' : ''}" data-c="">전체</button>${comps.map((c, i) => `<button class="${curState.c === String(i) ? 'on' : ''}" data-c="${i}" style="--sw:${COMP_COLS[i]}"><span class="dot"></span>${esc(c.name)}</button>`).join('')}</div>`;
    const showB = curState.b ? bands.filter((l) => l.k === curState.b) : bands;
    const showC = curState.c === '' ? [0, 1, 2, 3, 4] : [+curState.c];
    $('#curBody').innerHTML = part.p === 'content' ? curContent(showB, showC)
      : part.p === 'std' ? curStd(showB)
      : part.p === 'teach' ? curTeach()
      : part.p === 'link' ? curLink(showB)
      : curSkill(showB, showC);
    if (curState.s) { const r = $('#sk-' + curState.s); if (r) setTimeout(() => r.scrollIntoView({ block: 'center' }), 60); curState.s = ''; }
  }

  pages.about = (q) => {
    const view = ABOUT_VIEWS.some((v) => v.v === q.v) ? q.v || '' : '';
    app.innerHTML = `
    <section class="page-head"><div class="wrap">
      <span class="eyebrow">인천형 사회정서학습(SEL)</span>
      <h1>나와 세상을 깊이 경청하며<br>‘인간다움’을 기르는 교육</h1>
      <p class="lead about-lead">삶의 현장에서 4P(관찰 – 질문 – 탐구 – 행동)의 과정을 통해<br>
        나와 세상을 깊이 경청하며 사회정서역량을 기르고, 이를 바탕으로 나다움을 확립하고 타인과 동행하며,<br>
        궁극적으로는 ‘애기애타(愛己愛他)’의 인간다움을 갖추도록 이끄는 교육활동입니다.</p>
      <nav class="subnav" aria-label="인천형 사회정서학습 하위 메뉴">${ABOUT_VIEWS.map((v) => `<a href="#/about${v.v ? '?v=' + v.v : ''}" class="${v.v === view ? 'on' : ''}" ${v.v === view ? 'aria-current="page"' : ''}>${v.n}</a>`).join('')}</nav>
    </div></section>
    ${view === 'skills' ? aboutSkills() : view === 'cur' ? aboutCur() : aboutOverview(q)}`;

    if (view === 'cur') {
      curState.b = q.b || ''; curState.c = q.c != null ? String(q.c) : ''; curState.s = q.s || '';
      curState.p = CUR_PARTS.some((x) => x.p === q.p) ? q.p : 'skill';
      renderCur();
      $('#curFilter').addEventListener('click', (e) => {
        const b = e.target.closest('button'); if (!b) return;
        if (b.dataset.b != null) curState.b = b.dataset.b;
        if (b.dataset.c != null) curState.c = b.dataset.c;
        renderCur();
      });
      $('#curParts').addEventListener('click', (e) => {
        const b = e.target.closest('[data-p]'); if (!b) return;
        curState.p = b.dataset.p; renderCur();
        history.replaceState(null, '', '#/about?v=cur&p=' + curState.p);
      });
      return;
    }
    if (view) return;

    const fw = $('#fw'), det = $('#fwDetail');
    const show = (f) => {
      f = f || '';
      $$('.hit', fw).forEach((h) => h.classList.toggle('on', !!f && (h.dataset.f === f || (f === 'listen' && h.dataset.f === 'listen'))));
      fw.classList.toggle('has-on', !!f);
      det.innerHTML = fwDetail(f);
    };
    det.addEventListener('click', (e) => { const b = e.target.closest('button[data-f]'); if (b) { show(b.dataset.f); if (window.innerWidth < 900) det.scrollIntoView({ block: 'start' }); } });
    $$('.hit', fw).forEach((h) => {
      const go = () => { show(h.classList.contains('on') ? '' : h.dataset.f); if (window.innerWidth < 900) det.scrollIntoView({ behavior: 'smooth', block: 'start' }); };
      h.addEventListener('click', go);
      h.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } });
    });
    show(q.f || '');
    if (q.f) setTimeout(() => $('#framework').scrollIntoView({ block: 'start' }), 0);
  };

  /* ═════════ 수업 설계 ═════════ */
  MAP.forEach((r) => { r.id = r.l + '|' + r.c; r.linked = r.m !== '00000'; });
  const MAP_LINKED = MAP.filter((r) => r.linked).length;
  const LV = { elem: '초', mid: '중', high: '고' };
  const LV_FULL = { elem: '초등학교', mid: '중학교', high: '고등학교' };
  const mapState = { subj: '', comps: [], q: '', limit: 60, scope: 'sel' };
  const inBasket = (id) => basket.some((b) => b.id === id);
  const subjKey = (r) => LV[r.l] + ' · ' + r.s;
  const subjLabel = (r) => r.s + (r.k ? ' › ' + r.k : '');

  function mapMatch(r, q) {
    return (!mapState.subj || subjKey(r) === mapState.subj) && (!q || (r.c + r.t + r.s + (r.k || '') + r.a).toLowerCase().includes(q));
  }
  function mapBase(scope = mapState.scope) {
    const q = mapState.q.trim().toLowerCase();
    return MAP.filter((r) => (scope === 'all' || r.linked) && mapMatch(r, q));
  }
  function stdRow(r) {
    const pills = S.competencies.filter((c) => r.m[c.id] === '1').map((c) => `<span class="pill p${c.id}">${esc(c.name)}</span>`).join('');
    const on = inBasket(r.id);
    return `<div class="std ${r.linked ? '' : 'unlinked'}"><div class="code">${esc(r.c)}<small>${esc(subjLabel(r))}${r.a ? ' · ' + esc(r.a) : ''}</small></div>
      <div><div class="txt">${esc(r.t)}</div><div class="pills">${pills || '<span class="muted small">연결 표시 없음 · 수업 설계에 따라 연계할 수 있어요</span>'}</div></div>
      <button class="add-btn ${on ? 'in' : ''}" data-add="${esc(r.id)}" aria-pressed="${on}">${on ? '✓ 담음' : '+ 담기'}</button></div>`;
  }
  function renderMapList() {
    if (!$('#stdList')) return;
    const base = mapBase();
    const list = base.filter((r) => mapState.comps.every((i) => r.m[i] === '1'));
    $$('#mapScope button').forEach((b) => { const on = b.dataset.scope === mapState.scope; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
    $('#compBars').innerHTML = S.competencies.map((c) => {
      const n = base.filter((r) => r.m[c.id] === '1').length;
      const den = base.filter((r) => r.linked).length;
      const pct = den ? Math.round((n / den) * 100) : 0;
      return `<button class="comp-bar ${mapState.comps.includes(c.id) ? 'on' : ''}" data-comp="${c.id}" aria-pressed="${mapState.comps.includes(c.id)}">
        <div class="top-line"><span>${esc(c.name)}</span><span>${n}</span></div><div class="track"><div class="fill" style="width:${pct}%;background:${c.color}"></div></div></button>`;
    }).join('');
    $('#mapCount').innerHTML = `<span><b style="color:var(--ink)">${list.length}개</b> 성취기준${mapState.scope === 'sel' ? ' · 사회정서역량 연결 표시된 것' : ' · 전체'}${mapState.comps.length ? ' · 선택한 역량을 모두 포함' : ''}</span><span>역량 막대를 눌러 거르기</span>`;
    let empty = '<div class="empty">조건에 맞는 성취기준이 없습니다.</div>';
    if (!list.length && mapState.scope === 'sel') {
      const more = mapBase('all').filter((r) => mapState.comps.every((i) => r.m[i] === '1')).length;
      if (more) empty = `<div class="empty">사회정서역량 연결이 표시된 성취기준 중에는 없습니다.<br><button class="btn primary sm" id="toAll" style="margin-top:12px">전체 교과 성취기준에서 ${more}개 보기</button></div>`;
    }
    $('#stdList').innerHTML = list.length ? list.slice(0, mapState.limit).map(stdRow).join('') : empty;
    const ta = $('#toAll'); if (ta) ta.addEventListener('click', () => { mapState.scope = 'all'; mapState.limit = 60; renderMapList(); });
    $('#mapMore').innerHTML = list.length > mapState.limit ? `<button class="btn ghost sm" id="moreBtn">더 보기 (${list.length - mapState.limit}개 남음)</button>` : '';
    const mb = $('#moreBtn'); if (mb) mb.addEventListener('click', () => { mapState.limit += 80; renderMapList(); });
  }

  function mapTool() {
    const subs = ['elem', 'mid', 'high'].map((l) => [l, [...new Set(MAP.filter((r) => r.l === l).map((r) => r.s))]]);
    return `
      <div class="filters">
        <div class="filter-row">
          <div class="search">${I.search}<input id="mapQ" type="search" placeholder="성취기준 코드·내용·교과로 검색 (예: 9도, [6국, 감정, 협력)" value="${esc(mapState.q)}"></div>
          <select id="mapSubj" aria-label="학교급 · 교과"><option value="">전체 학교급 · 교과</option>${subs.map(([l, ss]) => `<optgroup label="${LV_FULL[l]}">${ss.map((s) => { const k = LV[l] + ' · ' + s; return `<option value="${esc(k)}" ${k === mapState.subj ? 'selected' : ''}>${esc(k)}</option>`; }).join('')}</optgroup>`).join('')}</select>
          <button class="btn ghost sm" id="mapReset">초기화</button>
        </div>
        <div class="seg-row" id="mapScope" role="group" aria-label="보기 범위"><span class="lbl">보기</span>
          <button data-scope="sel">사회정서역량 연결 표시 ${MAP_LINKED}개</button><button data-scope="all">전체 교과 성취기준 ${MAP.length.toLocaleString()}개</button></div>
      </div>
      <div class="comp-bars" id="compBars"></div>
      <div class="result-line" id="mapCount"></div>
      <div class="std-list" id="stdList"></div>
      <div class="more" id="mapMore"></div>
      <div class="map-basis">
        <b>연결 표시는 이렇게 만들었어요</b>
        <p>연결 표시는 인천형 SEL DB(2026. 12.)에 정리된 교과 성취기준–사회정서역량 연결을 그대로 옮긴 것으로, 하나의 <b>예시</b>입니다. 수업 의도와 내용, 학생 특성에 맞게 바꾸어 활용하세요. ‘연결 필요’로 남아 있는 성취기준도 수업 설계에 따라 사회정서학습과 연계할 수 있습니다.</p>
        <p class="muted small">초·중·고 2022 개정 교육과정 공통·선택 과목 ${MAP.length.toLocaleString()}개(특성화고 전문 교과 제외) 중 ${MAP_LINKED}개에 연결이 표시되어 있습니다.</p>
      </div>`;
  }
  function bindMapTool() {
    renderMapList();
    $('#mapSubj').addEventListener('change', (e) => { mapState.subj = e.target.value; mapState.limit = 60; renderMapList(); });
    $('#mapQ').addEventListener('input', (e) => { mapState.q = e.target.value; mapState.limit = 60; renderMapList(); });
    $('#mapScope').addEventListener('click', (e) => { const b = e.target.closest('[data-scope]'); if (!b) return; mapState.scope = b.dataset.scope; mapState.limit = 60; renderMapList(); });
    $('#mapReset').addEventListener('click', () => { Object.assign(mapState, { subj: '', comps: [], q: '', limit: 60, scope: 'sel' }); pages.design({ t: 'map' }); });
    $('#compBars').addEventListener('click', (e) => {
      const b = e.target.closest('[data-comp]'); if (!b) return;
      const i = +b.dataset.comp, k = mapState.comps.indexOf(i);
      if (k >= 0) mapState.comps.splice(k, 1); else mapState.comps.push(i);
      mapState.limit = 60; renderMapList();
    });
    $('#stdList').addEventListener('click', (e) => {
      const b = e.target.closest('[data-add]'); if (!b) return;
      const id = b.dataset.add, r = MAP.find((x) => x.id === id);
      if (inBasket(id)) { basket = basket.filter((x) => x.id !== id); toast('바구니에서 뺐습니다'); }
      else { basket.push({ id, c: r.c, s: subjLabel(r), t: r.t, m: r.m, note: '' }); toast('수업 설계 바구니에 담았습니다'); }
      saveBasket(); b.outerHTML = stdRow(r).match(/<button[\s\S]*<\/button>/)[0];
    });
  }

  function designMap() {
    return `<div class="map-intro">
        <ol class="flow"><li><b>학교급 · 교과 고르기</b><span>담당 학년의 교과를 고르거나 성취기준 코드로 검색</span></li><li><b>연결된 역량 확인</b><span>성취기준마다 표시된 사회정서역량을 보고 막대로 거르기</span></li><li><b>바구니에 담기</b><span>17차시 계획표로 인쇄하거나 CSV로 내려받기</span></li></ol>
        <p class="muted small">역량을 먼저 정하고 SEL 성취기준·수업주제·과정안까지 만들려면 <a href="#/design?t=std">역량 출발형 (성취기준형 앱)</a>을 쓰세요.</p>
      </div>` + mapTool();
  }
  function designStd() {
    const app2 = S.design.std;
    const src = embedSrc(app2.url);
    const toMap = `<p class="note" style="margin-top:16px">담당 교과의 성취기준이 이미 정해져 있다면 <a href="#/design?t=map"><b>교과 출발형</b></a>에서 교과 성취기준을 먼저 찾고 연결된 사회정서역량을 확인할 수 있습니다.</p>`;
    if (!app2.url) return `<p class="note">성취기준형 수업 설계 앱은 개발 중이며 완성되면 여기에 연결됩니다.</p>` + toMap;
    if (!app2.embed) return `<div class="card" style="display:flex;justify-content:space-between;align-items:center;gap:16px;flex-wrap:wrap;margin-bottom:8px;border-color:var(--t2)">
          <div><b style="font-size:18px">성취기준형 수업 설계 앱</b><p class="muted" style="margin:2px 0 0">${esc(app2.desc)}</p></div>
          <a class="btn primary" href="${esc(src)}" target="_blank" rel="noopener">설계 앱 열기 ${I.ext}</a></div>` + toMap;
    return `
      <div class="embed-bar"><span>핵심역량 → 기술 → 학년 → 성취기준 → 수업주제 → 과정안 순서로 골라 보세요. 교과에서 출발하려면 <a href="#/design?t=map">교과 출발형</a>.</span>
        <a class="btn ghost sm" href="${esc(src)}" target="_blank" rel="noopener">새 창에서 크게 열기 ${I.ext}</a></div>
      <iframe class="embed-app" src="${esc(src)}" title="성취기준형 수업 설계"></iframe>`;
  }
  /* 한 파일판에서는 파일 안에 넣어 둔 페이지를 blob 주소로 띄운다 */
  const pageBlobs = {};
  function embedSrc(url) {
    const b64 = window.SEL_FILES && window.SEL_FILES[url];
    if (!b64) return url;
    if (!pageBlobs[url]) {
      const bin = atob(b64), u8 = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
      pageBlobs[url] = URL.createObjectURL(new Blob([u8], { type: 'text/html;charset=utf-8' }));
    }
    return pageBlobs[url];
  }
  function designTopic() {
    const t = S.design.topic;
    return t.url
      ? `<div class="soon" style="border-style:solid"><div class="big">🧭</div><h3>주제선택형 수업 설계</h3><p>${esc(t.desc)}</p><p style="margin-top:18px"><a class="btn primary" href="${esc(t.url)}" target="_blank" rel="noopener">설계 앱 열기 ${I.ext}</a></p></div>`
      : `<div class="soon"><div class="big">🧭</div><h3>주제선택형 수업 설계 · 개발 중</h3><p>${esc(t.desc)}</p>
          <p class="muted small" style="margin-top:16px">완성되면 이 자리에 연결됩니다.</p>
          <div class="chips" style="justify-content:center;margin-top:18px">${S.competencies.map((c) => `<span class="chip"><span class="dot" style="background:${c.color}"></span>${esc(c.name)}</span>`).join('')}</div></div>`;
  }
  const DESIGN_MODES = ['std', 'map', 'topic'];
  pages.design = (q) => {
    // 주제선택형이 아직 개발 중이면 역량 출발형(성취기준형)을 먼저 보여 준다
    const mode = DESIGN_MODES.includes(q.t) ? q.t : (S.design.topic.url ? 'topic' : 'std');
    if (q.c != null && q.c !== '') mapState.comps = [+q.c];
    mapState.limit = 60;
    const tagOf = (k) => k === 'map' ? ['green', '바로 쓰기'] : S.design[k].url ? ['green', '연결됨'] : ['', '개발 중'];
    app.innerHTML = `
    <section class="page-head"><div class="wrap">
      <span class="eyebrow">수업 설계</span>
      <h1>우리 반 사회정서학습 수업 설계</h1>
      <p class="lead">사회정서역량에서 출발할지, 담당 교과의 성취기준에서 출발할지 골라 학년별 17차시 수업을 설계합니다.</p>
    </div></section>
    <section class="section tight" style="padding-top:8px"><div class="wrap">
      <div class="mode-tabs three" role="tablist">
        ${DESIGN_MODES.map((k) => { const d = S.design[k], [tc, tt] = tagOf(k); return `<button class="mode-tab ${mode === k ? 'on' : ''}" role="tab" aria-selected="${mode === k}" data-mode="${k}">
          <span class="tag ${tc} st">${tt}</span><b>${esc(d.name)}</b><span>${esc(d.desc)}</span></button>`; }).join('')}
      </div>
      <div id="designBody">${mode === 'map' ? designMap() : mode === 'std' ? designStd() : designTopic()}</div>
    </div></section>`;
    $$('.mode-tab', app).forEach((b) => b.addEventListener('click', () => { location.hash = '#/design?t=' + b.dataset.mode; }));
    if (mode === 'map') bindMapTool();
  };

  /* ── 수업 설계 바구니 ── */
  function saveBasket() { store.set('sel.basket', basket); $('#basketCnt').textContent = basket.length; $('#basketFab').hidden = !basket.length; }
  const drawer = $('#drawer'), dbg = $('#drawerBg');
  function openDrawer() { renderDrawer(); drawer.classList.add('open'); dbg.classList.add('open'); setTimeout(() => { const x = $('.x', drawer); if (x) x.focus(); }, 50); }
  function closeDrawer() { drawer.classList.remove('open'); dbg.classList.remove('open'); renderMapList(); }
  const compNames = (m) => S.competencies.filter((c) => m[c.id] === '1').map((c) => c.name);
  function renderDrawer() {
    drawer.innerHTML = `<header><h3>수업 설계 바구니</h3><span class="tag">${basket.length}차시</span><button class="x" aria-label="닫기">×</button></header>
      <div class="body">
        <input class="plan-title" id="planTitle" value="${esc(planTitle)}" aria-label="계획 제목">
        ${basket.length ? basket.map((b, i) => `<div class="b-item">
          <span class="no">${i + 1}</span>
          <div><div class="c">${esc(b.c)} <span class="muted" style="font-weight:600">${esc(b.s)}</span></div><div class="t">${esc(b.t)}</div>
            <div class="pills" style="display:flex;flex-wrap:wrap;gap:4px;margin-top:6px">${S.competencies.filter((c) => b.m[c.id] === '1').map((c) => `<span class="pill p${c.id}">${esc(c.name)}</span>`).join('')}</div>
            <input data-note="${i}" value="${esc(b.note)}" placeholder="활동 아이디어·연계 자료 메모 (예: 수업 나침반 3차시)"></div>
          <div class="ops"><button data-up="${i}" aria-label="위로">↑</button><button data-down="${i}" aria-label="아래로">↓</button><button data-del="${i}" aria-label="빼기">×</button></div>
        </div>`).join('') : `<div class="empty">아직 담은 성취기준이 없습니다.<br>수업 설계 › 교과 출발형에서 ‘+ 담기’를 눌러 보세요.</div>`}
        ${basket.length ? `<p class="muted small" style="margin-top:12px">학년별 17차시 기준 · 현재 ${basket.length}차시 ${basket.length >= 17 ? '✓' : `(${17 - basket.length}차시 더 필요)`}</p>` : ''}
      </div>
      <footer>
        <button class="btn primary sm" id="bPrint" ${basket.length ? '' : 'disabled'}>계획표 인쇄</button>
        <button class="btn ghost sm" id="bCsv" ${basket.length ? '' : 'disabled'}>CSV 내려받기</button>
        <button class="btn ghost sm" id="bClear" style="margin-left:auto" ${basket.length ? '' : 'disabled'}>비우기</button>
      </footer>`;
    $('.x', drawer).addEventListener('click', closeDrawer);
    $('#planTitle').addEventListener('input', (e) => { planTitle = e.target.value; store.set('sel.planTitle', planTitle); });
    $$('[data-note]', drawer).forEach((inp) => inp.addEventListener('input', () => { basket[+inp.dataset.note].note = inp.value; store.set('sel.basket', basket); }));
    drawer.querySelector('.body').addEventListener('click', (e) => {
      const t = e.target; let i;
      if ((i = t.dataset.up) != null && +i > 0) { [basket[+i - 1], basket[+i]] = [basket[+i], basket[+i - 1]]; }
      else if ((i = t.dataset.down) != null && +i < basket.length - 1) { [basket[+i + 1], basket[+i]] = [basket[+i], basket[+i + 1]]; }
      else if ((i = t.dataset.del) != null) { basket.splice(+i, 1); }
      else return;
      saveBasket(); renderDrawer();
    });
    const pr = $('#bPrint'); if (pr) pr.addEventListener('click', printPlan);
    const cs = $('#bCsv'); if (cs) cs.addEventListener('click', downloadCsv);
    const cl = $('#bClear'); if (cl) cl.addEventListener('click', () => { if (confirm('바구니를 비울까요?')) { basket = []; saveBasket(); renderDrawer(); } });
  }
  function printPlan() {
    $('#print-area').innerHTML = `<h1>${esc(planTitle)}</h1><p>인천형 사회정서학습 · 학년별 17차시 연계 계획 (${new Date().toLocaleDateString('ko-KR')})</p>
      <table><thead><tr><th style="width:6%">차시</th><th style="width:14%">성취기준</th><th style="width:12%">교과</th><th>성취기준 내용</th><th style="width:18%">사회정서역량</th><th style="width:20%">활동·메모</th></tr></thead>
      <tbody>${basket.map((b, i) => `<tr><td class="c">${i + 1}</td><td>${esc(b.c)}</td><td>${esc(b.s)}</td><td>${esc(b.t)}</td><td>${esc(compNames(b.m).join(', '))}</td><td>${esc(b.note)}</td></tr>`).join('')}</tbody></table>`;
    window.print();
  }
  function downloadCsv() {
    const q = (v) => '"' + String(v ?? '').replace(/"/g, '""') + '"';
    const rows = [['차시', '성취기준', '교과', '내용', ...S.competencies.map((c) => c.name), '활동·메모']]
      .concat(basket.map((b, i) => [i + 1, b.c, b.s, b.t, ...S.competencies.map((c) => (b.m[c.id] === '1' ? 'O' : '')), b.note]));
    const blob = new Blob(['﻿' + rows.map((r) => r.map(q).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = (planTitle || 'SEL 계획') + '.csv';
    document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }
  $('#basketFab').addEventListener('click', openDrawer);
  dbg.addEventListener('click', closeDrawer);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && drawer.classList.contains('open')) closeDrawer(); });

  /* ═════════ 가정 연계 ═════════ */
  function copyText(t) {
    const done = () => toast('복사했습니다');
    const fallback = () => { const ta = document.createElement('textarea'); ta.value = t; document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); done(); } catch (e) { /* ignore */ } ta.remove(); };
    if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(t).then(done, fallback); else fallback();
  }
  pages.family = () => {
    const H = S.homeTalk;
    const bg = ['var(--c-sa-bg)', 'var(--c-sm-bg)', 'var(--c-so-bg)', '#fde7e5'];
    const talk = (list, col) => `<ol class="situ" style="--tc:${col}">${list.map((x) => `<li>
        <div class="when"><span>이럴 때</span>${esc(x.w)}</div>
        <div class="say"><span>이렇게</span><q>${esc(x.t)}</q><button data-copy="${esc(x.t)}" aria-label="‘${esc(x.t)}’ 복사">복사</button></div></li>`).join('')}</ol>`;
    app.innerHTML = `
    <section class="page-head"><div class="wrap">
      <span class="eyebrow">가정 연계</span>
      <h1>가정과 함께 지도해요</h1>
      <p class="lead">학교에서의 배움이 가정의 대화로 이어질 때 사회정서역량은 일상이 됩니다. 부모님이 자녀와 이야기할 때 상황에 맞게 꺼낼 수 있는 질문과 공감의 말을 모았습니다. 가정통신문이나 알림장에 복사해 쓰세요.</p>
    </div></section>
    <section class="section tight"><div class="wrap">
      <div class="talk-grid">
        <div class="talk"><h2 class="talk-h" style="color:var(--c-so)">이럴 때 이렇게 물어요 <small>마음을 여는 질문</small></h2>${talk(H.ask, 'var(--c-so)')}</div>
        <div class="talk"><h2 class="talk-h" style="color:var(--coral-ink)">이럴 때 이렇게 공감해요 <small>마음을 받아 주는 말</small></h2>${talk(H.empathy, 'var(--coral)')}</div>
      </div>
    </div></section>
    <section class="section alt"><div class="wrap">
      <div class="sec-head"><span class="eyebrow">마음 응원 문장 · 부모님 → 자녀</span><h2>부모님이 자녀에게 건네는 한마디</h2>
        <p class="lead">아침 등굣길이나 잠들기 전, 자녀에게 직접 말해 주거나 쪽지로 건네 보세요.</p></div>
      <div class="cheers">${H.cheer.map((t, i) => `<div style="background:${bg[i % 4]}"><q>${esc(t)}</q><button data-copy="${esc(t)}">복사</button></div>`).join('')}</div>
    </div></section>
    ${CUR.family && CUR.family.length ? `<section class="section"><div class="wrap">
      <div class="sec-head"><span class="eyebrow">학부모 사회정서기술 · 교육과정 도움자료 부록2·3</span><h2>부모님이 함께 실천하는 사회정서기술</h2>
        <p class="lead">자녀의 사회정서발달을 돕고 학교와 긍정적인 관계를 맺도록, 보호자가 실천할 수 있는 기술을 5대 역량별로 정리한 것입니다. 자녀의 학교급을 골라 보세요.</p></div>
      <div class="seg-row" id="parBand" role="group" aria-label="자녀의 학교급"><span class="lbl">학교급</span>
        <button data-b="" class="on">모든 학교급 공통</button>${CUR.levels.map((l) => `<button data-b="${l.k}">${esc(l.short)}</button>`).join('')}</div>
      <div id="parBody" class="par-one">${parentSkills('', '')}</div>
      <p class="muted small" style="margin-top:14px">지역사회 연계 프로그램 예시는 <a href="#/about?v=cur&p=link">인천형 SEL › 교육과정 · 가정·지역사회 연계</a>에서 볼 수 있습니다.</p>
    </div></section>` : ''}
    <section class="section"><div class="wrap">
      <div class="sec-head"><span class="eyebrow">가정 연계 자료</span><h2>마음이음 소식지와 독서 기반 프로그램</h2>
        <p class="lead">월간 「마음이음」 소식지는 매달 학교를 통해 가정통신문으로 받거나, 에듀아이에 가입해 찾아볼 수 있습니다. 학부모 사회정서기술, 가족과 함께하는 SEL 활동, 아이와 소통하는 방법, 독서 기반 활동, 마음이음 기록지, 추천도서·영상이 담겨 있습니다.</p>
        <p class="muted small" style="margin-top:8px">버튼을 누르면 에듀아이 사회정서학습(SEL) 메뉴가 열립니다(로그인 필요). 아래 ‘위치’를 따라 찾아가세요.</p></div>
      <div class="mats">${S.materials.filter((m) => m.path && m.type.includes('가정')).map(matCard).join('')}</div>
    </div></section>`;
    $$('[data-copy]', app).forEach((b) => b.addEventListener('click', () => copyText(b.dataset.copy)));
    const pb = $('#parBand');
    if (pb) pb.addEventListener('click', (e) => {
      const b = e.target.closest('[data-b]'); if (!b) return;
      $$('button', pb).forEach((x) => x.classList.toggle('on', x === b));
      $('#parBody').innerHTML = parentSkills(b.dataset.b, '');
    });
  };

  /* ═════════ 범교과 ═════════ */
  pages.cross = (q) => {
    const cur = S.cross.find((c) => c.id === q.t) || S.cross[0];
    const item = (it) => `<article class="card cross-item">
      <div class="meta"><span class="tag">${esc(it.tag)}</span>${it.year ? `<span class="tag">${it.year}</span>` : ''}</div>
      <h3>${esc(it.t)}</h3><p>${esc(it.d)}</p>
      <div class="acts">${it.file
        ? `<a class="file-btn dark" href="${encodeURI(it.file)}" data-file="${esc(it.file)}" target="_blank" rel="noopener">${I.file}${esc(it.size || '자료 열기')}</a>`
        : `<a class="file-btn dark" href="${esc(it.url)}" target="_blank" rel="noopener">${I.ext}사이트에서 보기</a>`}</div>
    </article>`;
    app.innerHTML = `
    <section class="page-head"><div class="wrap">
      <span class="eyebrow">범교과</span>
      <h1>범교과 학습주제와 사회정서학습</h1>
      <p class="lead">학교폭력 예방교육과 마음건강(생명존중)교육은 사회정서역량과 맞닿아 있습니다. 범교과 시간에 사회정서학습을 적용해 함께 운영해 보세요.</p>
    </div></section>
    <section class="section tight" style="padding-top:8px"><div class="wrap">
      <div class="cross-tabs" role="tablist">${S.cross.map((c) => `<button role="tab" style="--xc:${c.color}" class="${c === cur ? 'on' : ''}" aria-selected="${c === cur}" data-t="${c.id}">${c.emoji} ${esc(c.name)} <small>${c.items.length}</small></button>`).join('')}</div>
      <div class="cross-intro" style="--xc:${cur.color}">
        <div class="card"><h2>${cur.emoji} ${esc(cur.name)}</h2><p>${esc(cur.lead)}</p><div class="hours">${cur.hours}</div></div>
        <div class="card"><b>연결되는 사회정서역량 <span class="muted" style="font-weight:600">${cur.comps.length} / 5</span></b>
          <ul class="x-comps">${cur.comps.map((x) => { const c = S.competencies[x.c]; return `<li><a href="#/about?f=c${x.c}" class="pill p${x.c}">${esc(c.name)}</a><span>${esc(x.why)}</span></li>`; }).join('')}</ul>
        </div>
      </div>
      <div class="result-line"><span><b style="color:var(--ink)">${cur.items.length}종</b> 수업 자료</span><span>${cur.id === 'mind' ? '인천광역시교육청 누리집 게시글로 연결됩니다' : 'PDF는 새 창에서 열립니다'}</span></div>
      <div class="cross-items">${cur.items.map(item).join('')}</div>
    </div></section>`;
    $$('.cross-tabs button', app).forEach((b) => b.addEventListener('click', () => { location.hash = '#/cross?t=' + b.dataset.t; }));
  };

  /* ═════════ 자료실 (에듀아이) ═════════ */
  const LIB_TABS = [
    { id: '', n: '전체', f: () => true },
    { id: 'lesson', n: '수업 자료', d: '레시피·길잡이·나침반', f: (m) => m.cat === 'lesson' },
    { id: 'ai', n: 'AI 연계', d: 'AI 도구 활용 수업', f: (m) => m.type === 'AI 연계' },
    { id: 'hakja', n: '학교자율시간', d: '초5 과목', f: (m) => m.cat === 'hakja' },
    { id: 'home', n: '가정 연계', d: '소식지·자료집', f: (m) => m.type.includes('가정') },
    { id: 'case', n: '실천 사례', d: '시범학(년)교', f: (m) => m.cat === 'case' }
  ];
  const libState = { tab: '', year: '', lv: '', q: '' };
  /* 학교급: '공통(all)' 자료는 어느 학교급을 골라도 함께 보입니다 */
  const LIB_LV = SEL_LV.filter((l) => l.id !== 'all');
  const lvFit = (m) => !libState.lv || m.lv.includes(libState.lv) || m.lv.includes('all');
  function renderLibrary() {
    const tab = LIB_TABS.find((t) => t.id === libState.tab) || LIB_TABS[0];
    $('#libTabs').innerHTML = LIB_TABS.map((t) => `<button class="${libState.tab === t.id ? 'on' : ''}" data-tab="${t.id}"><b>${esc(t.n)}</b><span>${EDUI_MATS.filter((m) => t.f(m) && lvFit(m)).length}종${t.d ? ' · ' + esc(t.d) : ''}</span></button>`).join('');
    $$('#libLv button').forEach((b) => b.classList.toggle('on', b.dataset.lv === libState.lv));
    const q = libState.q.trim().toLowerCase();
    const list = EDUI_MATS.filter((m) => tab.f(m) && lvFit(m) && (!libState.year || String(m.year) === libState.year) &&
      (!q || [m.title, m.desc, m.type, m.ver, m.path].join(' ').toLowerCase().includes(q))).sort((a, b) => b.year - a.year);
    $('#libCount').innerHTML = `<span><b style="color:var(--ink)">${list.length}종</b></span><span>버튼을 누르면 에듀아이 사회정서학습(SEL) 메뉴가 열립니다 · 로그인 후 ‘위치’를 따라 찾아가세요</span>`;
    $('#libList').innerHTML = list.length ? list.map(matCard).join('') : `<div class="empty" style="grid-column:1/-1">조건에 맞는 자료가 없습니다.</div>`;
  }
  pages.library = (q) => {
    if (q.tab != null) libState.tab = q.tab;
    const years = [...new Set(EDUI_MATS.map((m) => m.year))].sort((a, b) => b - a);
    app.innerHTML = `
    <section class="page-head"><div class="wrap">
      <span class="eyebrow">자료실</span>
      <h1>에듀아이에서 보는 인천형 SEL 자료</h1>
      <p class="lead">인천교육플랫폼 에듀아이에 탑재된 사회정서학습 수업 자료와 가정 연계 자료, 실천 사례를 탑재 위치와 함께 정리했습니다.</p>
      <div class="steps" style="margin-top:18px"><span>① 자료의 버튼으로 에듀아이 SEL 메뉴 열기</span><em>→</em><span>② 로그인</span><em>→</em><span>③ 수업자료 / 홍보자료</span><em>→</em><span>④ ‘위치’의 번호 찾기</span></div>
      <p style="margin-top:18px"><a class="btn primary" href="${EDUI_SEL}" target="_blank" rel="noopener">에듀아이 사회정서학습(SEL) 열기 ${I.ext}</a></p>
      <p class="muted small" style="margin-top:10px">에듀아이 게시글은 로그인해야 열리기 때문에 자료마다 바로 가는 주소 대신 SEL 메뉴로 연결합니다.</p>
    </div></section>
    <section class="section tight" style="padding-top:8px"><div class="wrap">
      <div class="filters">
        <div class="tabs" id="libTabs" aria-label="분류"></div>
        <div class="filter-row">
          <div class="search">${I.search}<input id="libQ" type="search" placeholder="자료명, 내용, 탑재 위치로 검색" value="${esc(libState.q)}"></div>
          <select id="libYear" aria-label="연도"><option value="">전체 연도</option>${years.map((y) => `<option value="${y}" ${String(y) === libState.year ? 'selected' : ''}>${y}</option>`).join('')}</select>
        </div>
        <div class="seg-row" id="libLv" role="group" aria-label="학교급"><span class="lbl">학교급</span>
          <button data-lv="">전체</button>${LIB_LV.filter((l) => EDUI_MATS.some((m) => m.lv.includes(l.id))).map((l) => `<button data-lv="${l.id}">${esc(l.name)}</button>`).join('')}</div>
        <p class="muted small lib-subj">교과별로 찾으려면 <a href="#/design?t=map">수업 설계 › 교과 출발형</a>에서 학교급·교과를 고른 뒤, 연결된 역량에 맞는 자료를 여기에서 골라 보세요.</p>
      </div>
      <div class="result-line" id="libCount"></div>
      <div class="mats" id="libList"></div>
    </div></section>`;
    renderLibrary();
    $('#libTabs').addEventListener('click', (e) => { const b = e.target.closest('[data-tab]'); if (!b) return; libState.tab = b.dataset.tab; renderLibrary(); });
    $('#libQ').addEventListener('input', (e) => { libState.q = e.target.value; renderLibrary(); });
    $('#libYear').addEventListener('change', (e) => { libState.year = e.target.value; renderLibrary(); });
    $('#libLv').addEventListener('click', (e) => { const b = e.target.closest('[data-lv]'); if (!b) return; libState.lv = b.dataset.lv; renderLibrary(); });
  };

  /* ═════════ 관련사이트 ═════════ */
  const hostOf = (u) => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch (e) { return u; } };
  pages.sites = () => {
    app.innerHTML = `
    <section class="page-head"><div class="wrap">
      <span class="eyebrow">관련사이트</span>
      <h1>다른 기관의 사회정서학습 자료</h1>
      <p class="lead">교육부와 서울·경기·전북 교육청이 제공하는 사회정서학습(교육) 자료입니다. 인천형 자료와 함께 수업에 활용해 보세요.</p>
    </div></section>
    <section class="section tight" style="padding-top:8px"><div class="wrap">
      <div class="dir">${S.related.map((o, i) => `<section class="dir-row" style="--oc:${o.color}">
        <header><span class="no">${String(i + 1).padStart(2, '0')}</span><h2>${esc(o.org)}</h2><p>${esc(o.desc)}</p></header>
        <ul>${o.links.map((l) => `<li><a href="${esc(l.url)}" target="_blank" rel="noopener">
          <b>${esc(l.t)}</b><span class="d">${esc(l.d)}</span><span class="host">${esc(hostOf(l.url))} ${I.ext}</span></a></li>`).join('')}</ul>
      </section>`).join('')}</div>
    </div></section>`;
  };

  /* 한 파일판: 파일 안에 넣어 둔 PDF(window.SEL_FILES)를 새 창으로 열기 */
  const blobUrls = {};
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[data-file]');
    const b64 = a && window.SEL_FILES && window.SEL_FILES[a.dataset.file];
    if (!b64) return;
    e.preventDefault();
    if (!blobUrls[a.dataset.file]) {
      const bin = atob(b64), u8 = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
      blobUrls[a.dataset.file] = URL.createObjectURL(new Blob([u8], { type: 'application/pdf' }));
    }
    window.open(blobUrls[a.dataset.file] + (a.dataset.page ? '#page=' + a.dataset.page : ''), '_blank');
  });

  /* ── 시작 ── */
  $('#basketCnt').textContent = basket.length;
  render();
})();
