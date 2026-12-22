/**
 * Paperclip landing page V2 — regression & acceptance harness.
 *
 * Covers the master brief's acceptance criteria (§18):
 *   A. SEO / head metadata
 *   B. Approved-copy fidelity (verbatim V2 baseline, §6)
 *   C. Section structure + narrative order (§16)
 *   D. Conversion discipline (one dominant CTA, consistent wording, §16)
 *   E. Content accuracy / product boundaries (§17) + certainty numbers
 *   F. Assets & engineering hygiene (no external origins, no fake APIs)
 *   G. Accessibility structure (§13)
 *   H. Design tokens & responsive/motion rules (§7, §11, §12)
 *   I. Dynamic behaviour (FAQ, nav, waitlist honesty, no console errors)
 *
 * Run:
 *   $env:NODE_PATH = "C:\Users\surendhar\AppData\Local\Temp\opencode\paperclip-prototype-test\node_modules"
 *   node landing/tests/validate.js
 */
const fs = require('fs');
const path = require('path');
const { JSDOM, VirtualConsole } = require('jsdom');

const root = path.resolve(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(root, f), 'utf8');

const rawHtml = read('index.html');
const rawCss = read('styles.css');
const rawJs = read('app.js');

// Comment-stripped variants: files may *document* what they avoid.
const strip = (s, kind) => {
  let out = s.replace(/<!--[\s\S]*?-->/g, '');
  out = out.replace(/\/\*[\s\S]*?\*\//g, '');
  if (kind === 'js') out = out.replace(/\/\/[^\n]*/g, '');
  return out;
};
const html = strip(rawHtml);
const css = strip(rawCss);
const js = strip(rawJs, 'js');

const results = [];
function check(name, ok) { results.push({ name, ok: !!ok }); }

/* ============================================================ A. SEO/head */
check('A1 title exactly "Paperclip, Hiring-Decision Intelligence"',
  /<title>Paperclip, Hiring-Decision Intelligence<\/title>/.test(html));
check('A2 meta description exactly per brief §15',
  html.includes('Evaluate candidates against role requirements, understand the evidence behind every assessment and make more informed hiring decisions with Paperclip.'));
check('A3 Open Graph metadata present',
  ['og:type', 'og:site_name', 'og:title', 'og:description'].every((p) =>
    html.includes(`property="${p}"`)));
check('A4 Twitter card present and requests the large-image format only',
  html.includes('name="twitter:card" content="summary_large_image"') &&
  !/name="twitter:card" content="summary"/.test(html));
check('A5 favicon present + file exists',
  html.includes('rel="icon"') && fs.existsSync(path.join(root, 'assets/icon-light.svg')));
check('A6 canonical present and equals the confirmed production homepage',
  (html.match(/rel="canonical" href="([^"]+)"/g) || []).length === 1 &&
  html.includes('<link rel="canonical" href="https://paperclipbyikaiva.vercel.app/" />'));
check('A6b og:image + full OG image block present, absolute, single occurrence',
  (() => {
    const domImg = html.match(/property="og:image" content="([^"]+)"/g) || [];
    return domImg.length === 1 &&
      domImg[0].includes('https://paperclipbyikaiva.vercel.app/assets/og-image-v3.png') &&
      ['og:image:width" content="1200', 'og:image:height" content="630',
       'og:image:type" content="image/png', 'og:image:alt'].every((p) => html.includes(p)) &&
      (html.match(/property="og:url"/g) || []).length === 1 &&
      html.includes('property="og:url" content="https://paperclipbyikaiva.vercel.app/"');
  })());
check('A6c og:image asset exists on disk with exact 1200x630 PNG dimensions',
  (() => {
    const f = path.join(root, 'assets/og-image-v3.png');
    if (!fs.existsSync(f)) return false;
    const b = fs.readFileSync(f);
    // PNG signature + IHDR width/height at fixed offsets
    return b.length > 24 && b.slice(0, 8).equals(Buffer.from([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A])) &&
      b.readUInt32BE(16) === 1200 && b.readUInt32BE(20) === 630;
  })());
check('A6d twitter card is summary_large_image with image matching og:image',
  html.includes('name="twitter:card" content="summary_large_image"') &&
  html.includes('name="twitter:image" content="https://paperclipbyikaiva.vercel.app/assets/og-image-v3.png"') &&
  // large-card safety: the shared image must be the full 1200x630 landscape
  // asset, never an icon/favicon/thumbnail path
  html.includes('property="og:image" content="https://paperclipbyikaiva.vercel.app/assets/og-image-v3.png"') &&
  !/\.(ico|svg)(?=")/.test((html.match(/property="og:image" content="[^"]+"/) || [''])[0]) &&
  !/name="twitter:card" content="summary"/.test(html));
check('A6e no duplicate Open Graph / Twitter tags',
  (() => {
    const props = ['og:type', 'og:site_name', 'og:title', 'og:description', 'og:url',
      'og:image', 'og:image:width', 'og:image:height', 'og:image:type', 'og:image:alt'];
    const names = ['twitter:card', 'twitter:title', 'twitter:description', 'twitter:image', 'twitter:image:alt'];
    return props.every((p) => (html.match(new RegExp(`property="${p}"`, 'g')) || []).length === 1) &&
      names.every((n) => (html.match(new RegExp(`name="${n}"`, 'g')) || []).length === 1);
  })());
check('A6f every absolute URL points at the confirmed production domain only',
  (() => {
    const urls = (html.match(/https?:\/\/[^"\s]+/g) || []);
    return urls.length > 0 && urls.every((u) =>
      u.startsWith('https://paperclipbyikaiva.vercel.app/'));
  })());
check('A7 lang attribute set', /<html lang="en">/.test(html));
check('A8 viewport present', html.includes('name="viewport"'));

/* ================================================== B. approved copy (§6) */
const COPY = [
  // 01 navigation
  'How it works', 'Why Paperclip', 'FAQ', 'Join the waitlist',
  // 02 hero
  'HIRING-DECISION INTELLIGENCE',
  'Find the candidates worth your next interview.',
  "Paperclip evaluates candidate evidence against your role requirements, explains why candidates fit, and surfaces claims worth examining.",
  'See how it works',
  'Built around evidence. Final decisions stay yours.',
  // 03 problem
  'THE PROBLEM WITH MODERN HIRING',
  'When every resume looks impressive, knowing who actually is becomes harder.',
  'A polished resume is easy to produce. Demonstrating the experience behind it is harder.',
  'Applications are easy to polish.',
  'AI-assisted resumes make it easier to present experience in exactly the language recruiters expect. Matching keywords no longer tells the whole story.',
  'Screening leaves too much to interpretation.',
  'Verification happens too late.',
  "The problem isn't a lack of applicants. It's a lack of reliable signals about who deserves attention.",
  // 04 product introduction
  'MEET PAPERCLIP',
  'Look beyond what candidates say. Understand what their evidence supports.',
  'Not another resume summariser. A more structured way to make screening decisions.',
  // 05 how it works
  'FROM APPLICATION TO INFORMED DECISION',
  'Three stages. A clearer picture of every candidate.',
  'Define what the role actually requires.',
  'Evaluate evidence. Not just presentation.',
  'Examine claims before committing interview time.',
  'Supported evidence.',
  'Partially supported evidence.',
  'Missing or insufficient evidence.',
  'A missing signal is not automatically a negative one.',
  'Paperclip helps narrow the gap between what a candidate presents and what a recruiter has reason to believe.',
  // 06 differentiation
  'MORE THAN A MATCH SCORE',
  'A recommendation should come with a reason.',
  'Role-specific evaluation.',
  'Evidence-backed reasoning.',
  'Consistent assessment.',
  'Traceable results.',
  'Human accountability.',
  // 07 human story
  'WHY THIS MATTERS',
  "Somewhere in that pile is someone you haven't found yet.",
  "They aren't necessarily the loudest applicant. They may not have the most impressive presentation.",
  'Every honest candidate deserves to be found. Every recruiter deserves to know why they chose the right person.',
  // 08 trust
  'BUILT AROUND ACCOUNTABLE DECISIONS',
  "AI can assist the assessment. It shouldn't own the decision.",
  'No unexplained scores.',
  'No fabricated certainty.',
  'No hidden mandatory failures.',
  'No silent changes to previous assessments.',
  'The recruiter remains responsible.',
  // 09 workflow
  'LESS CONTEXT SWITCHING. MORE MEANINGFUL REVIEW.',
  'Hiring intelligence, closer to where recruiting happens.',
  "Paperclip is designed to work within the recruiter's existing candidate-review workflow,",
  "The goal isn't to introduce another complicated hiring system.",
  // 10 final CTA
  'A BETTER WAY TO SCREEN CANDIDATES IS COMING.',
  'Make your next hiring decision with more than a resume.',
  "Join the Paperclip waitlist to hear when we're ready.",
  'Enter your work email address',
  'Occasional emails from Ikaiva Studio. Reply to unsubscribe.',
  // 12 footer
  'Hiring-decision intelligence.',
  'Ranked. Explained. Verified.',
  'Every honest candidate deserves to be found. Every recruiter deserves to know why.',
  '© <span id="year">2026</span> Paperclip. All rights reserved.'
];
// Compare copy against whitespace-normalised source (copy is line-wrapped in HTML).
const flat = rawHtml.replace(/\s+/g, ' ');
const missingCopy = COPY.filter((s) => !flat.includes(s.replace(/\s+/g, ' ')));
check(`B1 all ${COPY.length} approved copy strings present verbatim`, missingCopy.length === 0);
if (missingCopy.length) console.log('  missing copy: ' + JSON.stringify(missingCopy.slice(0, 5)));

const flatFaq = flat;
const FAQ_COPY = [
  ['What is Paperclip?', 'hiring-decision intelligence platform that helps recruiters evaluate candidates against defined role requirements'],
  ['Who is Paperclip built for?', 'recruiters and talent acquisition teams, particularly those handling high application volumes'],
  ['How does Paperclip evaluate candidates?', 'published role configuration containing mandatory and preferred requirements, evaluation criteria and associated weights'],
  ['Does Paperclip automatically reject candidates?', 'Recruiters retain responsibility for hiring decisions.'],
  ["What happens when a candidate doesn't provide enough evidence?", 'Insufficient evidence is identified as such.'],
  ['How does Paperclip address AI-generated resumes?', 'planned structured AI interview capability'],
  ['Does Paperclip support Naukri?', 'being developed with Naukri as its initial recruitment-platform integration'],
  ['Is Paperclip available yet?', 'preparing for launch. Join the waitlist to receive an update when early access becomes available']
];
check('B2 all 8 FAQ questions + answers present verbatim',
  FAQ_COPY.every(([q, a]) => flatFaq.includes(q) && flatFaq.includes(a)));

check('B3 brand wordmark lowercase "paperclip" used as artwork alt',
  /alt="paperclip"/.test(html));
check('B4 hero refinement: removed promotional sentence absent (no bold lede)',
  !flat.includes('Spend less time sorting through applications') &&
  !html.includes('lede-strong'));

/* ==================================== C. structure + narrative order (§16) */
const ORDER = ['problem', 'product', 'how', 'why', 'story', 'trust', 'workflow', 'waitlist', 'faq'];
let lastIdx = -1; let orderOk = true;
ORDER.forEach((id) => {
  const i = html.indexOf(`id="${id}"`);
  if (i < 0 || i < lastIdx) orderOk = false;
  else lastIdx = i;
});
check('C1 section ids exist in brief narrative order (PROBLEM→…→ACTION→FAQ)', orderOk);
check('C2 hero is the first section inside <main>',
  html.indexOf('<main') < html.indexOf('class="hero"') &&
  html.indexOf('class="hero"') < html.indexOf('id="problem"'));
check('C3 header/nav precedes main; footer follows main',
  html.indexOf('<header') < html.indexOf('<main') &&
  html.indexOf('</main>') < html.indexOf('<footer'));
check('C4 three distinct problem blocks', (html.match(/problem-item/g) || []).length === 3);
check('C5 three numbered stages', (html.match(/stage-num mono">STAGE/g) || []).length === 3);
check('C6 five differentiation features', (html.match(/feature-num mono">0/g) || []).length === 5);
check('C7 five trust principles', (html.match(/trust-list/g) || []).length === 1 &&
  (rawHtml.match(/<li>\s*<h3>No |<li>\s*<h3>The recruiter/g) || []).length === 5);
check('C8 human story shows 48 A4 sheets with intact corners and #212 highlighted', (() => {
  const pool = new JSDOM(html).window.document.querySelector('.pool');
  return pool?.querySelectorAll('.pool-tile').length === 48 &&
    pool.querySelectorAll('.pool-tile--shaded').length === 14 &&
    pool.querySelector('.pool-tile--found:not(.pool-tile--shaded)')?.textContent === '#212' &&
    /\.pool-tile\s*\{[^}]*aspect-ratio:\s*210\s*\/\s*297/.test(css) &&
    !/\.pool-tile[^{}]*\{[^}]*clip-path:/.test(css);
})());
check('C9 exactly one waitlist form (single conversion point)',
  (html.match(/id="waitlistForm"/g) || []).length === 1);

/* ============================================== D. conversion discipline */
const ctaBtns = [];
const allCtas = [];
{
  const tmp = new JSDOM(html).window.document;
  tmp.querySelectorAll('a.btn, button.btn').forEach((el) => ctaBtns.push(el.textContent.trim()));
  tmp.querySelectorAll('a, button').forEach((el) => {
    if (el.textContent.trim() === 'Join the waitlist') allCtas.push(el);
  });
}
check('D1 all button-style CTAs use the exact approved wording',
  ctaBtns.length > 0 && ctaBtns.every((t) => t === 'Join the waitlist' || t === 'See how it works\u00a0↓'));
check('D2 dominant CTA "Join the waitlist" appears ≥4 times (links + submit)',
  allCtas.length >= 4 && allCtas.every((el) =>
    el.tagName === 'BUTTON' || (el.getAttribute('href') || '') === '#waitlist'));
check('D3 no competing CTA wording (Get started / Sign up / Book demo / Subscribe)',
  !/\b(Get started|Sign up|Book a demo|Book demo|Subscribe|Start free trial)\b/i.test(html));
check('D4 secondary CTA points to #how; primary CTAs point to #waitlist',
  html.includes('href="#how">See how it works') &&
  (html.match(/href="#waitlist"/g) || []).length >= 4);
check('D5 no fabricated social proof (testimonials, logos, ratings)',
  !/\b(testimonial|case study|trusted by|rated |stars?)\b/i.test(html));

/* ========================== E. content accuracy, boundaries, certainty */
const FORBIDDEN = [
  /we guarantee/i, /guaranteed (to|results|hires|accuracy|better)/i, /guarantee(s)? (better|faster|more)/i,
  /revolutionis/i, /the future of hiring/i, /supercharge/i,
  /unlock ai/i, /transform your recruitment/i, /game[- ]changing/i, /cutting[- ]edge/i,
  /proven to reduce/i, /verified employment/i, /background checks?\b/i,
  /\bautomatically (hires|rejects all)\b/i
];
check('E1 no forbidden hype or unestablished claims',
  FORBIDDEN.every((re) => !re.test(html)));

const bodyText = new JSDOM(html).window.document.body.textContent.replace(/\s+/g, ' ');
const pct = bodyText.match(/\d+(?:\.\d+)?%/g) || [];
check('E2 the only percentage on the page is the structural 100% pin-rate guarantee',
  pct.length > 0 && pct.every((p) => p === '100%'));

check('E3 certainty strip present with honest framing (not performance stats)',
  html.includes('CERTAINTY BY DESIGN') &&
  html.includes('Structural guarantees of how Paperclip evaluates, not performance statistics.'));
check('E4 certainty numbers: 100% pinned / 0 fabricated / 5 verdicts / 0 auto-rejections',
  ['100%', 'of results pinned to the configuration version',
   'scores, verdicts or evidence fabricated',
   'defined verdict outcomes', 'automated rejections'].every((s) => html.includes(s)));
check('E5 all five canonical verdicts named in the certainty strip',
  ['Strong Match', 'Match', 'Partial Match', 'Not Recommended', 'Insufficient Evidence']
    .every((v) => html.includes(v)));

check('E6 AI first-round interview labelled as planned capability',
  html.includes('planned AI first-round interview capability') &&
  html.includes('planned structured AI interview capability') &&
  html.includes('planned capability, not yet available'));
check('E7 Naukri framed as initial integration only (no broad compatibility claim)',
  html.includes('beginning with Naukri') &&
  html.includes('initial recruitment-platform integration') &&
  !/\b(LinkedIn|Indeed|Monster|Shine|TimesJobs|Upwork|Greenhouse|Workday)\b/.test(bodyText));
check('E8 recruiter retains final authority (stated in trust + hero microcopy)',
  bodyText.includes('The final hiring decision belongs to the human recruiter.') &&
  bodyText.includes('Final decisions stay yours.'));
check('E9 sample data labelled on every product visual (≥5 tags + captions)',
  (html.match(/SAMPLE DATA/g) || []).length >= 5 &&
  (html.match(/Illustrative interface/g) || []).length >= 4);
check('E10 no invented performance statistics anywhere in visible text',
  !/\b\d{1,3}%\b(?!\s*(of results|—|,|\)))/.test(bodyText.replace('100% of results', '')) &&
  !/\b(saves?|reduced?|faster|increase[ds]?)\s+\d+/i.test(bodyText));
check('E11 no fabricated metrics inside visuals (scores always paired with reasons)',
  !/\b\d{2}\s*(score|pts|points)\b/i.test(bodyText));
check('E12 human story caption states tiles are not statistics',
  html.includes('every tile is an application, not a statistic'));

/* ========================================= F. assets & engineering hygiene */
check('F1 no external origins in html/css/js (no CDNs, trackers, APIs); only the confirmed production domain is allowed',
  (() => {
    const urls = (html + css + js).match(/https?:\/\/[^\s"')]+/gi) || [];
    return urls.every((u) => u.startsWith('https://paperclipbyikaiva.vercel.app/'));
  })());
check('F2 no tracking or subscriber storage', !/sendBeacon|localStorage|sessionStorage|document\.cookie/.test(js));
check('F3 same-origin signup only', js.includes("fetch('/api/waitlist'") && !js.includes('SUPABASE'));
check('F4 no placeholder links (every #anchor resolves, no bare "#")',
  (() => {
    const ids = new Set((html.match(/id="[^"]+"/g) || []).map((s) => s.slice(4, -1)));
    const hrefs = html.match(/href="#[^"]*"/g) || [];
    return hrefs.length > 0 && hrefs.every((h) => {
      const target = h.slice(7, -1);
      return target.length > 0 && ids.has(target);
    });
  })());
check('F5 all local assets referenced exist (fonts, svgs)',
  (() => {
    const refs = [
      ...(css.match(/url\("([^"]+)"\)/g) || []).map((s) => s.slice(5, -2)),
      ...(html.match(/src="([^"]+)"/g) || []).map((s) => s.slice(5, -1)),
      ...(html.match(/href="(assets[^"]+)"/g) || []).map((s) => s.slice(6, -1))
    ];
    const required = [
      'assets/combined-dark.svg', 'assets/icon-light.svg',
      'assets/fonts/Geist-VariableFont_wght.ttf',
      'assets/fonts/Geist-Italic-VariableFont_wght.ttf',
      'assets/fonts/GeistPixel-Regular-VariableFont_ELSH.ttf'
    ];
    return required.every(r => refs.includes(r)) && refs.every(r => fs.existsSync(path.join(root, r)));
  })());
check('F6 Geist Sans and Geist Pixel Square bundled with licenses',
  ['Geist-VariableFont_wght.ttf', 'Geist-Italic-VariableFont_wght.ttf',
   'GeistPixel-Regular-VariableFont_ELSH.ttf', 'OFL-Geist.txt', 'OFL-GeistPixel.txt']
    .every(name => fs.existsSync(path.join(root, 'assets/fonts', name))) &&
  rawCss.includes('font-variation-settings: "ELSH" 1') && !rawCss.includes('IBM Plex'));
check('F7 supplied logo in header, footer and social preview',
  (html.match(/src="assets\/combined-dark\.svg"/g) || []).length === 2 &&
  read('og-source.html').includes('src="assets/combined-dark.svg"') &&
  fs.existsSync(path.join(root, 'assets/icon-light.svg')));
check('F8 no console-error sources (no inline event handlers with errors, scripts valid)',
  !/ on(click|load|error)=/.test(html));

/* ==================================================== G. accessibility (§13) */
const dom = new JSDOM(html);
const doc = dom.window.document;
check('G1 exactly one h1', doc.querySelectorAll('h1').length === 1);
{
  const levels = Array.from(doc.querySelectorAll('h1,h2,h3,h4,h5,h6'))
    .map((h) => Number(h.tagName[1]));
  let ok = levels.length > 0 && levels[0] === 1;
  for (let i = 1; i < levels.length; i++) if (levels[i] - levels[i - 1] > 1) ok = false;
  check('G2 heading hierarchy never skips a level', ok);
}
check('G3 every img has an alt attribute',
  Array.from(doc.querySelectorAll('img')).every((i) => i.hasAttribute('alt')));
check('G4 email input has a real label',
  !!doc.querySelector('label[for="waitlistEmail"]'));
check('G5 status region is aria-live polite + aria-describedby wired',
  doc.getElementById('waitlistStatus')?.getAttribute('aria-live') === 'polite' &&
  (doc.getElementById('waitlistEmail')?.getAttribute('aria-describedby') || '').includes('waitlistStatus'));
check('G6 all 8 FAQ triggers are buttons with aria-expanded + aria-controls',
  doc.querySelectorAll('.faq-trigger').length === 8 &&
  Array.from(doc.querySelectorAll('.faq-trigger')).every((b) =>
    b.tagName === 'BUTTON' && b.hasAttribute('aria-expanded') && b.hasAttribute('aria-controls')));
check('G7 FAQ panels are hidden regions tied to their trigger',
  Array.from(doc.querySelectorAll('.faq-a')).every((p) =>
    p.hidden && p.getAttribute('role') === 'region' && p.hasAttribute('aria-labelledby')));
check('G8 landmark structure: header/nav/main/footer',
  ['header', 'nav', 'main', 'footer'].every((t) => doc.querySelector(t)));
check('G9 skip link to main content present',
  !!doc.querySelector('a.skip-link[href="#main"]') && !!doc.getElementById('main'));
check('G10 mobile menu button exposes aria-expanded/aria-controls',
  doc.getElementById('navToggle')?.getAttribute('aria-expanded') === 'false' &&
  doc.getElementById('navToggle')?.getAttribute('aria-controls') === 'navMenu');
check('G11 decorative pool marked with role="img + descriptive label',
  doc.querySelector('.pool')?.getAttribute('role') === 'img' &&
  (doc.querySelector('.pool')?.getAttribute('aria-label') || '').length > 40);
check('G12 product visuals carry accessible names (figure/aria-label or caption)',
  Array.from(doc.querySelectorAll('figure.mock')).every((f) =>
    f.hasAttribute('aria-label') || f.querySelector('figcaption')));

/* ============================== H. tokens, motion, responsive (§7/§11/§12) */
check('H1 hex colours confined to :root token block',
  !/#[0-9a-fA-F]{3,8}\b/.test(css.replace(/:root\s*{[^}]*}/, '')));
check('H2 components reference tokens (no raw colours in rules)',
  /var\(--c-ink\)/.test(css) && /var\(--c-paper\)/.test(css));
check('H3 reduced-motion support in CSS',
  css.includes('prefers-reduced-motion: reduce'));
check('Companions stay decorative and outside product proof and controls',
  doc.querySelectorAll('.companion').length === 9 &&
  Array.from(doc.querySelectorAll('figure.mock, .pool, .certainty')).every(visual => {
    const node = (visual.matches('figure') ? visual.parentElement : visual).querySelector(':scope > .companion');
    return node && node.getAttribute('aria-hidden') === 'true' && node.tabIndex === -1 &&
      !node.closest('button,a,figure,form');
  }));
check('H4 visible keyboard focus states',
  css.includes(':focus-visible'));
check('H5 no horizontal overflow guard on body',
  /body\s*{[^}]*overflow-x:\s*hidden/.test(css.replace(/\n/g, ' ')));
check('H6 sticky-header anchor offset (scroll-margin-top)',
  css.includes('scroll-margin-top'));
check('H7 responsive breakpoints present (1024 / 860 / 640)',
  ['max-width: 1024px', 'max-width: 860px', 'max-width: 640px'].every((b) => css.includes(b)));
check('H8 mobile rules: stacked form + nav toggle shown/hidden per breakpoint',
  css.includes('.field-row { flex-direction: column') &&
  (css.match(/\.nav-toggle/g) || []).length >= 2);
check('H9 type scale uses clamp() for responsive hierarchy',
  (css.match(/clamp\(/g) || []).length >= 5);
check('H10 min-width:0 grid guards against overflow',
  css.includes('minmax(0,'));
check('H11 page ships at owner-approved default scale (root zoom 0.9)',
  /(^|[^-\w])html\s*\{[^}]*zoom:\s*0\.9/.test(css));

/* ============================== M. mobile-only experience (≤767px) */
const mEls = Array.from(doc.querySelectorAll('.m-only'));
const dEls = Array.from(doc.querySelectorAll('.d-only'));
const mText = mEls.map((e) => e.textContent).join(' ').replace(/\s+/g, ' ').trim();

check('M1 dedicated mobile breakpoint (max-width: 767px) present',
  css.includes('max-width: 767px'));
check('M2 variant system: .m-only hidden by default, .d-only hidden at ≤767 with !important',
  /\.m-only\s*\{\s*display:\s*none/.test(css) &&
  /\.d-only\s*\{\s*display:\s*none\s*!important/.test(css));
check('M3 copy variants across every section (≥18 mobile, ≥25 desktop-only)',
  mEls.length >= 18 && dEls.length >= 25);
check('M4 key mobile strings present (condensed but meaning-preserving)',
  [
    "Paperclip evaluates candidates' evidence against your role",
    'Keywords are not proof',
    'after the time is spent',
    'not keyword similarity',
    'same published, versioned configuration',
    'planned, not yet available',
    'exactly what the team needs',
    'never treated as proof of a missing capability',
    'a more informed version of the process you already run',
    "See what's supported, partial and unknown"
  ].every((s) => mText.includes(s)));
check('M5 mobile copy carries no forbidden claims, hype or invented stats',
  FORBIDDEN.every((re) => !re.test(mText)) &&
  !/\b\d{1,3}%/.test(mText) &&
  !/\b(testimonial|trusted by|rated )\b/i.test(mText) &&
  !/\b(saves?|reduced?|faster|increase[ds]?)\s+\d+/i.test(mText));
check('M6 material qualifications retained on mobile (planned AI + Naukri-in-progress + recruiter authority)',
  /planned/i.test(mText) &&
  Array.from(doc.querySelectorAll('p')).some((p) =>
    p.textContent.includes('beginning with Naukri') &&
    !p.classList.contains('d-only')) &&
  doc.body.textContent.includes('Final decisions stay yours.') &&
  doc.body.textContent.includes('The final hiring decision belongs to the human recruiter.'));
check('M7 desktop copy untouched: every B1 approved string still in source (d-only only hides it)',
  missingCopy.length === 0);
check('M8 CTA behaviour unchanged on mobile (form, links, wording all present in DOM)',
  doc.getElementById('waitlistForm') !== null &&
  ctaBtns.length > 0 && allCtas.length >= 4);

/* ================================================== I. dynamic behaviour */
function loadPage() {
  const errors = [];
  const vc = new VirtualConsole();
  vc.on('jsdomError', (e) => errors.push('jsdomError: ' + e.message));
  vc.on('error', (...a) => errors.push('console.error: ' + a.join(' ')));
  const d = new JSDOM(html, {
    url: 'http://127.0.0.1:4180/',
    runScripts: 'outside-only',
    virtualConsole: vc
  });
  d.window.eval(rawJs);
  return { window: d.window, doc: d.window.document, errors };
}

const p = loadPage();
const $ = (s) => p.doc.querySelector(s);
const txt = (s) => ($(s) ? $(s).textContent.replace(/\s+/g, ' ').trim() : '');

check('I1 controller runs with zero console/jsdom errors', p.errors.length === 0);
check('I2 footer year filled dynamically', /^\d{4}$/.test(txt('#year')));

// FAQ accordion (must run against the DYNAMIC page, not the static parse)
{
  const b = p.doc.querySelector('.faq-trigger');
  const panel = p.doc.getElementById(b.getAttribute('aria-controls'));
  b.click();
  check('I3 FAQ opens on click (aria-expanded + panel visible)',
    b.getAttribute('aria-expanded') === 'true' && panel.hidden === false);
  b.click();
  check('I4 FAQ closes again (state is reversible)',
    b.getAttribute('aria-expanded') === 'false' && panel.hidden === true);
}

// Mobile nav menu
{
  const t = $('#navToggle'); const m = $('#navMenu');
  t.click();
  check('I5 mobile menu opens with aria-expanded true',
    t.getAttribute('aria-expanded') === 'true' && m.hidden === false);
  p.doc.dispatchEvent(new p.window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  check('I6 Escape closes the mobile menu',
    t.getAttribute('aria-expanded') === 'false' && m.hidden === true);
}

// Waitlist validation and confirmed responses
(async function () {
  const tick = () => new Promise((r) => setTimeout(r, 0));
  const form = $('#waitlistForm'); const input = $('#waitlistEmail');
  const status = () => txt('#waitlistStatus');
  const fire = (v) => {
    input.value = v;
    form.dispatchEvent(new p.window.Event('submit', { bubbles: true, cancelable: true }));
  };

  fire('');
  check('I7 empty email → validation error + aria-invalid',
    status().includes('Enter your work email address') &&
    input.getAttribute('aria-invalid') === 'true');

  fire('not-an-email');
  check('I8 invalid email → format error',
    status().includes('does not look like a valid email'));

  const consent = $('#waitlistConsent');
  fire('person@example.com');
  check('Consent starts unchecked and is mandatory', !consent.checked && consent.getAttribute('aria-invalid') === 'true');
  let calls = 0;
  let result = 'joined', code = 201;
  p.window.fetch = async (url, options) => {
    calls++;
    if (code === 0) throw Error('Offline');
    return {status:code,json:async()=>({result})};
  };
  p.window.AbortSignal.timeout = () => undefined;
  consent.checked = true;
  fire('person@example.com');
  fire('person@example.com');
  check('One request in flight', calls === 1 && $('#waitlistSubmit').disabled);
  await tick();
  check('Signup confirmed and consent reset', status().includes("You're on the list") && !consent.checked);
  for (const [http, value, message] of [[200,'duplicate','already registered'],[429,'limited','Too many'],[503,'joined','try again'],[0,'','try again']]) {
    code=http; result=value; consent.checked=true;
    fire('person@example.com');
    await tick();
    check('Signup response '+http, status().includes(message) && !$('#waitlistSubmit').disabled);
  }
  check('No browser errors on submit', p.errors.length === 0);

  // Reveal fallback (jsdom has no IntersectionObserver → everything visible)
  check('I14 content revealed when IntersectionObserver unavailable',
    p.doc.querySelectorAll('[data-reveal].is-visible').length > 0);

  /* ------------------------------------------------------------- report */
  const passed = results.filter((r) => r.ok).length;
  const failed = results.length - passed;
  if (failed > 0) {
    results.filter((r) => !r.ok).forEach((r) => console.log('FAIL: ' + r.name));
    if (p.errors.length) p.errors.slice(0, 5).forEach((e) => console.log('  ' + e));
  }
  console.log(`Checks: ${results.length}, passed: ${passed}, failed: ${failed}`);
  process.exit(failed > 0 ? 1 : 0);
})().catch((e) => {
  console.error('HARNESS ERROR:', e);
  process.exit(2);
});
