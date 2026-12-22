/* Manak Setu — demo app logic (vanilla JS, no build step) */
const $ = (s, el=document) => el.querySelector(s);
const $$ = (s, el=document) => [...el.querySelectorAll(s)];
const store = {
  get(k, d){ try{ return JSON.parse(localStorage.getItem(k)) ?? d; }catch{ return d; } },
  set(k, v){ try{ localStorage.setItem(k, JSON.stringify(v)); }catch{} }
};
const SUPPORTED_LANGUAGES = ["en", "hi", "kn", "ta", "te"];
const localeForLanguage = {en:"en-IN", hi:"hi-IN", kn:"kn-IN", ta:"ta-IN", te:"te-IN"};
let lang = SUPPORTED_LANGUAGES.includes(store.get("ms_lang", "en")) ? store.get("ms_lang", "en") : "en";
let lastProduct = null;
let renderFaq;
let renderLanguageDependentChat;
const t = key => I18N[lang][key] ?? I18N.en[key] ?? key;
const format = (key, values={}) => Object.entries(values).reduce(
  (text, [name, value]) => text.replaceAll(`{${name}}`, value), t(key)
);

/* ---------------- Tabs ---------------- */
function showTab(name){
  $$(".tab").forEach(b => {
    const active = b.dataset.tab === name;
    b.classList.toggle("active", active);
    b.setAttribute("aria-selected", active);
    b.tabIndex = active ? 0 : -1;
  });
  $$(".panel").forEach(p => p.classList.toggle("active", p.id === "panel-" + name));
}
$("#tabs").addEventListener("click", e => { const b = e.target.closest(".tab"); if(b) showTab(b.dataset.tab); });
$("#tabs").addEventListener("keydown", e => {
  if(!["ArrowLeft","ArrowRight","Home","End"].includes(e.key)) return;
  const tabs = $$(".tab"), current = tabs.indexOf(document.activeElement);
  if(current < 0) return;
  e.preventDefault();
  const next = e.key === "Home" ? 0 : e.key === "End" ? tabs.length - 1
    : (current + (e.key === "ArrowRight" ? 1 : -1) + tabs.length) % tabs.length;
  tabs[next].focus();
  showTab(tabs[next].dataset.tab);
});
showTab("assistant");

/* ---------------- Theme ---------------- */
function applyTheme(th){ document.documentElement.dataset.theme = th; store.set("ms_theme", th); }
applyTheme(store.get("ms_theme", "light"));
$("#themeBtn").addEventListener("click", () => applyTheme(document.documentElement.dataset.theme === "dark" ? "light" : "dark"));

/* ---------------- Language ---------------- */
function applyLang(l){
  if(!SUPPORTED_LANGUAGES.includes(l)) return;
  lang = l; store.set("ms_lang", l);
  document.documentElement.lang = l;
  document.title = t("documentTitle");
  $$("[data-i18n]").forEach(el => el.textContent = t(el.dataset.i18n));
  $$("[data-i18n-ph]").forEach(el => el.placeholder = t(el.dataset.i18nPh));
  $$("[data-i18n-aria]").forEach(el => el.setAttribute("aria-label", t(el.dataset.i18nAria)));
  $$("[data-i18n-title]").forEach(el => {
    el.title = t(el.dataset.i18nTitle);
    el.setAttribute("aria-label", el.title);
  });
  $$("#langToggle button").forEach(b => {
    const active = b.dataset.lang === l;
    b.classList.toggle("active", active);
    b.setAttribute("aria-pressed", active);
  });
  if($("#labState")?.options.length) $("#labState").options[0].textContent = t("allStates");
  if($("#labType")?.options.length) $("#labType").options[0].textContent = t("allProductTypes");
  if(typeof renderChecklist === "function") renderChecklist();
  if(typeof renderLabs === "function") renderLabs();
  if(typeof renderFaq === "function") renderFaq();
  if($("#wizardResult")?.innerHTML && $("#wizardForm")?.requestSubmit) $("#wizardForm").requestSubmit();
  window.dispatchEvent(new Event("languagechange"));
}
$("#langToggle").addEventListener("click", e => { const b = e.target.closest("button"); if(b) applyLang(b.dataset.lang); });

/* ---------------- Chat engine ---------------- */
const INTENTS = [
  { id:"documents", words:["document","documents","papers","required","checklist","दस्तावेज़","दस्तावेज","ದಾಖಲೆ","ஆவண","పత్ర"] },
  { id:"tests",     words:["test","tests","testing parameters","parameters","ಪರೀಕ್ಷೆ","சோதனை","పరీక్ష"] },
  { id:"lab",       words:["lab","labs","laboratory","प्रयोगशाला","लैब","ಪ್ರಯೋಗಾಲಯ","ஆய்வகம்","ప్రయోగశాల"] },
  { id:"time",      words:["how long","time","duration","days","weeks","months","समय","ಸಮಯ","நேரம்","కాలం"] },
  { id:"fee",       words:["fee","fees","cost","charges","price","शुल्क","ಶುಲ್ಕ","கட்டணம்","రుసుము"] },
  { id:"renew",     words:["renew","renewal","expire","validity","ಮರುನವೀಕರಣ","புதுப்பிப்பு","పునరుద్ధరణ"] },
  { id:"crs",       words:["crs","compulsory registration"] },
  { id:"isi",       words:["isi","isi mark","what is the mark"] },
  { id:"mandatory", words:["mandatory","compulsory","required by law","need certification","qco"] }
];

function normalise(q){
  let out = q.toLowerCase().trim();
  const synonyms = {...HI_SYNONYMS, ...MULTILINGUAL_SYNONYMS[lang]};
  for(const [word, english] of Object.entries(synonyms)) if(out.includes(word)) out += " " + english;
  return out;
}
function detectIntent(q){
  let best = null, bestLen = 0;
  for(const it of INTENTS) for(const w of it.words) if(q.includes(w) && w.length > bestLen){ best = it.id; bestLen = w.length; }
  return best;
}
function matchProduct(q){
  const tokens = q.split(/[^a-z0-9\-]+/).filter(x => x.length > 2);
  let best = null, bestScore = 0;
  for(const p of PRODUCTS){
    let s = 0;
    const terms = [...(p.aliases || []), p.name].map(value => value.toLowerCase());
    for(const a of terms){
      if(q.includes(a)){ s += a.length + 5; continue; }
      if(a.length < 4) continue;
      for(const token of tokens){
        if(Math.abs(token.length - a.length) > 2) continue;
        let previous = Array.from({length:a.length + 1}, (_, i) => i);
        for(let i = 1; i <= token.length; i++){
          const current = [i];
          for(let j = 1; j <= a.length; j++) current[j] = Math.min(current[j - 1] + 1, previous[j] + 1, previous[j - 1] + (token[i - 1] === a[j - 1] ? 0 : 1));
          previous = current;
        }
        const distance = previous[a.length];
        if(distance <= (a.length > 7 ? 2 : 1)) s += Math.max(1, a.length - distance);
      }
    }
    if(q.includes(p.code.toLowerCase().split(" ")[0] + " " + (p.code.split(" ")[1]||"").toLowerCase())) s += 12;
    const nameWords = p.name.toLowerCase().split(/[^a-z0-9]+/);
    for(const tk of tokens) if(nameWords.includes(tk)) s += 3;
    if(s > bestScore){ best = p; bestScore = s; }
  }
  return bestScore >= 6 ? best : null;
}

const schemePill = p => `<span class="pill ${p.mandatory ? "warn" : "ok"}">${t("scheme" + p.scheme)}${p.scheme === "Voluntary" ? "" : " · " + (p.mandatory ? t("mandatoryWord") : t("voluntaryWord"))}</span>`;
const list = arr => "<ul>" + arr.map(x => `<li>${x}</li>`).join("") + "</ul>";

function labsFor(p){ return LABS.filter(l => l.types.includes(p.sector)); }

function productCard(p){
  return `<strong>${p.name}</strong><br>${t("applicableStandardPrefix")} <span class="code">${p.code}</span><br>${schemePill(p)}
    <div style="margin-top:8px">${p.note}</div>
    <div class="source-note">${t("sampleInfo")}
    <a href="https://www.bis.gov.in/" target="_blank" rel="noopener noreferrer">${t("officialSource")}</a></div>
    <div style="margin-top:6px" class="small">${t("askMe")}</div>`;
}
function intentAnswer(intent, p){
  switch(intent){
    case "documents": return p ? `<strong>${format("botDocsFor", {product:p.name})}</strong>${list(SCHEME_DOCS[p.scheme])}` : t("botDocsGeneric");
    case "tests": return p ? `<strong>${format("botTestsFor", {code:p.code})}</strong>${list(p.tests)}` : t("botTestsGeneric");
    case "lab": return p
      ? `<strong>${format("botLabsFor", {sector:p.sector})}</strong>${list(labsFor(p).map(l => `${l.name} — ${l.city}, ${l.state}`))}`
      : t("botLabsGeneric");
    case "time": return p ? SCHEME_INFO[p.scheme].time : format("botTimeGeneric", {isi:SCHEME_INFO.ISI.time, crs:SCHEME_INFO.CRS.time});
    case "fee": return t("botFees");
    case "renew": return t("botRenew");
    case "crs": return `<strong>${t("schemeCRS")}</strong><br>${t("botCrsText")}`;
    case "isi": return `<strong>${t("schemeISI")}</strong><br>${t("botIsiText")}`;
    case "mandatory": return p
      ? format("botMandatoryProduct", {product:p.name, status:p.mandatory ? t("mandatoryWord") : t("voluntaryWord"), scheme:t("scheme" + p.scheme)})
      : t("botMandatoryGeneric");
  }
}
function followUps(p){
  return p ? [
    {label:t("chipDocuments"), query:`documents for ${p.aliases[0]}`},
    {label:t("chipTests"), query:`tests for ${p.aliases[0]}`},
    {label:t("chipLabs"), query:`labs for ${p.aliases[0]}`},
    {label:t("chipTimeline"), query:`how long for ${p.aliases[0]}`}
  ] : [
    {label:t("productHintLed"), query:"LED bulb"},
    {label:t("productHintCement"), query:"cement"},
    {label:t("productHintHelmet"), query:"helmet"},
    {label:t("productHintCrs"), query:"what is CRS?"}
  ];
}
function respond(raw){
  const q = normalise(raw);
  const intent = detectIntent(q);
  const found = matchProduct(q);
  const p = found || ((intent && lastProduct) ? lastProduct : null);
  if(found) lastProduct = found;
  if(intent) return { html: intentAnswer(intent, p), product: p };
  if(found)  return { html: productCard(found), product: found };
  return { html: t("fallback"), product: lastProduct };
}

/* chat rendering + history */
let history = store.get("ms_chat", []);
function addMsg(role, html, save=true, isText=false){
  const d = document.createElement("div");
  d.className = "msg " + role;
  if(isText) d.textContent = html; else d.innerHTML = html;
  if(role === "bot" && html !== t("welcome")){
    const controls = document.createElement("div");
    controls.className = "answer-feedback";
    controls.innerHTML = '<button type="button" aria-label="Read answer aloud" title="Read aloud">🔊</button><button type="button" aria-label="Helpful answer" title="Helpful">👍</button><button type="button" aria-label="Unhelpful answer" title="Not helpful">👎</button>';
    const [speak, up, down] = controls.querySelectorAll("button");
    speak.onclick = () => { if(!window.speechSynthesis) return; window.speechSynthesis.cancel(); const utterance = new SpeechSynthesisUtterance(d.innerText.replace(/🔊|👍|👎/g, " ")); utterance.lang = {en:"en-IN",hi:"hi-IN",kn:"kn-IN",ta:"ta-IN",te:"te-IN"}[lang] || "en-IN"; window.speechSynthesis.speak(utterance); };
    [up, down].forEach((button, index) => button.onclick = () => { store.set("ms_answer_feedback", [...store.get("ms_answer_feedback", []), {vote:index ? "down" : "up", question:history.filter(m => m.role === "user").at(-1)?.html || "", at:new Date().toISOString()}].slice(-200)); controls.dataset.vote = index ? "down" : "up"; });
    d.appendChild(controls);
  }
  $("#chatBody").appendChild(d);
  $("#chatBody").scrollTop = $("#chatBody").scrollHeight;
  if(save){ history.push({role, html, isText}); store.set("ms_chat", history.slice(-60)); }
}
function renderChips(list){
  $("#chipRow").innerHTML = "";
  list.forEach(item => {
    const b = document.createElement("button");
    b.className = "chip"; b.textContent = item.label;
    b.onclick = () => ask(item.query);
    $("#chipRow").appendChild(b);
  });
}
function ask(text){
  text = text.trim(); if(!text) return;
  addMsg("user", text, true, true);
  const typing = document.createElement("div");
  typing.className = "msg bot typing"; typing.innerHTML = "<span></span><span></span><span></span>";
  $("#chatBody").appendChild(typing); $("#chatBody").scrollTop = $("#chatBody").scrollHeight;
  setTimeout(() => {
    typing.remove();
    const r = respond(text);
    addMsg("bot", r.html);
    renderChips(followUps(r.product));
  }, 450);
}
function initChat(){
  renderLanguageDependentChat = () => {
    $("#chatBody").innerHTML = "";
    lastProduct = null;
    if(!history.length){
      addMsg("bot", t("welcome"), false);
      renderChips(followUps(null));
      return;
    }
    let previousQuestion = null;
    let latestProduct = null;
    history.forEach(message => {
      if(message.role === "user"){
        previousQuestion = message.isText ? message.html : null;
        addMsg(message.role, message.html, false, message.isText);
      }else if(previousQuestion){
        const answer = respond(previousQuestion);
        latestProduct = answer.product;
        addMsg("bot", answer.html, false);
      }else{
        addMsg("bot", t("welcome"), false);
      }
    });
    renderChips(followUps(latestProduct));
  };
  renderLanguageDependentChat();
}
window.addEventListener("languagechange", () => renderLanguageDependentChat?.());
$("#sendBtn").onclick = () => { ask($("#chatInput").value); $("#chatInput").value = ""; };
$("#chatInput").addEventListener("keydown", e => { if(e.key === "Enter"){ ask(e.target.value); e.target.value = ""; } });
$$(".try").forEach(a => a.addEventListener("click", e => { e.preventDefault(); ask(a.textContent); }));
$("#clearBtn").onclick = () => { history = []; store.set("ms_chat", []); lastProduct = null; $("#chatBody").innerHTML = ""; addMsg("bot", t("welcome")); renderChips(followUps(null)); };
$("#exportBtn").onclick = () => {
  const txt = history.map(m => (m.role === "user" ? `${t("exportYou")}: ` : `${t("exportBot")}: `) + (m.isText ? m.html : m.html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim())).join("\n\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([txt], {type:"text/plain"}));
  a.download = "manak-setu-chat.txt"; a.click(); URL.revokeObjectURL(a.href);
};

/* Voice input (Chrome/Edge) */
(function(){
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  const mic = $("#micBtn");
  if(!SR){ mic.style.display = "none"; return; }
  const rec = new SR(); rec.interimResults = false;
  mic.onclick = () => {
    rec.lang = {en:"en-IN", hi:"hi-IN", kn:"kn-IN", ta:"ta-IN", te:"te-IN"}[lang];
    mic.classList.add("on");
    rec.start();
  };
  rec.onresult = e => ask(e.results[0][0].transcript);
  if(!window.speechSynthesis) document.body.classList.add("no-speech-output");
  rec.onend = () => mic.classList.remove("on");
  rec.onerror = () => mic.classList.remove("on");
})();

/* ---------------- Search tab ---------------- */
/* ---------------- Checklist tab ---------------- */
let renderChecklist;
const TIMELINE_STAGE_KEYS = ["timelineStage1", "timelineStage2", "timelineStage3", "timelineStage4", "timelineStage5", "timelineStage6"];
function initChecklist(){
  $("#checkProduct").innerHTML = PRODUCTS.map(p => `<option value="${p.id}">${p.name} — ${p.code}</option>`).join("");
  renderChecklist = () => {
    const p = PRODUCTS.find(x => x.id === $("#checkProduct").value);
    const saved = store.get("ms_check_" + p.id, {});
    const items = [...SCHEME_DOCS[p.scheme].map((x,i) => ({k:"d"+i, label:x, list:"#docList"})), ...p.tests.map((x,i) => ({k:"t"+i, label:x, list:"#testList"}))];
    $("#docList").innerHTML = ""; $("#testList").innerHTML = "";
    items.forEach(it => {
      const li = document.createElement("li");
      li.className = saved[it.k] ? "done" : "";
      const inputId = `check-${p.id}-${it.k}`;
      li.innerHTML = `<input id="${inputId}" type="checkbox" ${saved[it.k] ? "checked" : ""}><label for="${inputId}">${it.label}</label>`;
      li.querySelector("input").onchange = e => { saved[it.k] = e.target.checked; store.set("ms_check_" + p.id, saved); renderChecklist(); };
      $(it.list).appendChild(li);
    });
    const done = items.filter(i => saved[i.k]).length;
    const pct = Math.round(done / items.length * 100);
    $("#progressBar").style.width = pct + "%";
    $("#progressText").textContent = format("progressText", {done, total:items.length, percent:pct});
    renderTimeline(p);
  };
  $("#checkProduct").onchange = renderChecklist;
  $("#printCheck").onclick = () => window.print();
  $("#shareCheck").onclick = () => {
    const product = PRODUCTS.find(item => item.id === $("#checkProduct").value);
    const checked = [...document.querySelectorAll("#docList input:checked, #testList input:checked")].length;
    const total = document.querySelectorAll("#docList input, #testList input").length;
    const message = `Manak Setu checklist for ${product.name} (${product.code}): ${checked}/${total} items complete. ${location.href}`;
    window.open("https://wa.me/?text=" + encodeURIComponent(message), "_blank", "noopener,noreferrer");
  };
  $("#saveReminder").onclick = saveReminder;
  $("#enableReminder").onclick = enableReminder;
  $("#reminderDate").onchange = () => store.set("ms_reminder_" + $("#checkProduct").value, $("#reminderDate").value);
  $("#checkProduct").addEventListener("change", () => {
    $("#reminderDate").value = store.get("ms_reminder_" + $("#checkProduct").value, "");
    checkReminder();
  });
  renderChecklist();
  $("#reminderDate").value = store.get("ms_reminder_" + $("#checkProduct").value, "");
  checkReminder();
}
function renderTimeline(p){
  const state = store.get("ms_timeline_" + p.id, {});
  $("#timelineList").innerHTML = TIMELINE_STAGE_KEYS.map((key,i) => {
    const id = `timeline-${p.id}-${i}`;
    return `<li><input type="checkbox" id="${id}" ${state[i] ? "checked" : ""}><label for="${id}">${t(key)}</label></li>`;
  }).join("");
  $("#timelineList").onchange = e => {
    if(!e.target.matches("input[type=checkbox]")) return;
    state[e.target.id.split("-").pop()] = e.target.checked;
    store.set("ms_timeline_" + p.id, state);
  };
}
function escapeHtml(value){
  return String(value).replace(/[&<>"']/g, character => ({
    "&":"&amp;", "<":"&lt;", ">":"&gt;", "\"":"&quot;", "'":"&#39;"
  })[character]);
}
function initIndustry(){
  const productSelect = $("#industryProduct");
  productSelect.innerHTML = PRODUCTS.map(product =>
    `<option value="${escapeHtml(product.id)}">${escapeHtml(product.name)}</option>`).join("");

  let product;
  let productOptions = [];
  let productDataset = [];
  let productModel;
  let productEvaluation;
  let productPrediction;
  let meanFeatures = {};
  let currentComparison = null;
  let comparisonVisible = false;
  let certificateVisible = false;

  function renderProductIndustries(){
    const previouslySelected = $$("#industryChoices input:checked").map(input => input.value);
    product = PRODUCTS.find(item => item.id === productSelect.value);
    productOptions = getProductIndustryOptions(product);
    productDataset = buildProductIndustryDataset(product, productOptions);
    productModel = trainIndustryForest(productDataset);
    productEvaluation = evaluateIndustryModel(productDataset, productModel);
    productPrediction = productModel.predict(INDUSTRY_PROFILES[product.sector]);
    meanFeatures = Object.fromEntries(productOptions.map(option => {
      const rows = productDataset.filter(row => row.industry === option.name);
      return [option.name, INDUSTRY_FEATURES.map((feature, index) =>
        rows.reduce((sum, row) => sum + row.features[index], 0) / rows.length)];
    }));
    const scoreTotal = productPrediction.ranked.reduce((sum, item) => sum + item.score, 0) || 1;
    const scores = Object.fromEntries(productPrediction.ranked.map(item =>
      [item.industry, item.score / scoreTotal]));
    const recommended = productPrediction.industry;
    $("#industryPrediction").innerHTML = `
      <article class="prediction-card">
        <span class="small">${t("industryTopMatch")}</span>
        <strong class="prediction-industry">${escapeHtml(recommended)}</strong>
        <span class="small">${format("illustrativeMatch", {score:Math.round(scores[recommended] * 100), code:escapeHtml(product.code)})}</span>
      </article>`;
    $("#industryChoices").innerHTML = productOptions.map((option, index) => `
      <label class="industry-option">
        <input type="checkbox" value="${escapeHtml(option.name)}" ${previouslySelected.length ? previouslySelected.includes(option.name) ? "checked" : "" : index < 2 ? "checked" : ""}>
        <span class="industry-option-copy">
          <strong>${escapeHtml(option.name)}${option.name === recommended ? ` <span class="recommended-badge">${t("topMatch")}</span>` : ""}</strong>
          <span>${escapeHtml(option.focus)}</span>
          <span>${format("modelMatch", {score:Math.round(scores[option.name] * 100)})}</span>
        </span>
        <span class="industry-option-meter" aria-hidden="true"><span style="width:${Math.round(scores[option.name] * 100)}%"></span></span>
      </label>`).join("");
    $("#industryComparison").innerHTML = "";
    $("#industryCertificate").innerHTML = "";
    $("#generateIndustryCertificate").disabled = true;
    $("#printIndustryCertificate").hidden = true;
    currentComparison = null;
    $("#modelMetrics").textContent = format("modelMetricsText", {
      total:productEvaluation.total,
      product:product.name,
      accuracy:Math.round(productEvaluation.accuracy * 100)
    });
    if(comparisonVisible) renderIndustryComparison();
    if(certificateVisible && currentComparison) renderIndustryCertificate();
  }

  function renderIndustryComparison(){
    const selected = $$("#industryChoices input:checked").map(input => input.value);
    if(selected.length < 2){
      comparisonVisible = false;
      certificateVisible = false;
      $("#industryComparison").innerHTML = `<p class="small" role="status">${t("industryAtLeastTwo")}</p>`;
      $("#generateIndustryCertificate").disabled = true;
      return;
    }
    const selectedOptions = productOptions.filter(option => selected.includes(option.name));
    const rawScores = Object.fromEntries(productPrediction.ranked.map(item => [item.industry, item.score]));
    const selectedTotal = selectedOptions.reduce((sum, option) => sum + rawScores[option.name], 0) || 1;
    const scores = Object.fromEntries(selectedOptions.map(option =>
      [option.name, rawScores[option.name] / selectedTotal]));
    const selectedRanked = selectedOptions.map(option => ({
      industry:option.name,
      score:scores[option.name],
      option,
      profile:meanFeatures[option.name]
    }))
      .sort((a, b) => b.score - a.score);
    const rows = [
      [t("randomForestMatch"), industry => `${Math.round(scores[industry] * 100)}%`],
      [t("randomForestRank"), industry =>
        `#${selectedRanked.findIndex(item => item.industry === industry) + 1}`],
      [t("industryFocus"), industry => productOptions.find(option => option.name === industry).focus],
      [t("illustrativeAdvantage"), industry => INDUSTRY_ROLE_DETAILS[productOptions.find(option => option.name === industry).role].advantage],
      [t("illustrativeTradeoff"), industry => INDUSTRY_ROLE_DETAILS[productOptions.find(option => option.name === industry).role].disadvantage],
      ...INDUSTRY_FEATURES.map((feature, index) => [
        feature.label, industry => `${Math.round(meanFeatures[industry][index])}/100`
      ])
    ];
    $("#industryComparison").innerHTML = `
      <h3>${format("comparisonFor", {product:escapeHtml(product.name)})}</h3>
      <div class="table-wrap industry-table-wrap"><table class="industry-profile-table">
        <thead><tr><th scope="col">${t("comparisonHeading")}</th>${selected.map(industry =>
          `<th scope="col">${escapeHtml(industry)}${industry === productPrediction.industry ? `<br><span class="recommended-badge">${t("topModelMatch")}</span>` : ""}</th>`
        ).join("")}</tr></thead>
        <tbody>${rows.map(([label, valueFor]) => `<tr><th scope="row">${escapeHtml(label)}</th>${selected.map(industry =>
          `<td>${escapeHtml(valueFor(industry))}</td>`).join("")}</tr>`).join("")}</tbody>
      </table></div>
      <p class="small">${format("modelDisclaimer", {tests:escapeHtml(product.tests.join(", "))})}</p>`;
    currentComparison = {
      product,
      recommended: productPrediction.industry,
      selected: selectedRanked
    };
    comparisonVisible = true;
    $("#industryCertificate").innerHTML = "";
    $("#generateIndustryCertificate").disabled = false;
    $("#printIndustryCertificate").hidden = true;
  }

  $("#compareIndustries").addEventListener("click", renderIndustryComparison);
  $("#industryChoices").addEventListener("change", () => {
    comparisonVisible = false;
    certificateVisible = false;
    $("#generateIndustryCertificate").disabled = true;
    $("#industryCertificate").innerHTML = "";
    $("#industryComparison").innerHTML = "";
    $("#printIndustryCertificate").hidden = true;
    currentComparison = null;
  });
  productSelect.addEventListener("change", () => {
    comparisonVisible = false;
    certificateVisible = false;
    renderProductIndustries();
  });
  function renderIndustryCertificate(scrollIntoView=false){
    if(!currentComparison) return;
    const issuedAt = new Date();
    const comparisonRows = currentComparison.selected.map((item, index) =>
      `<tr><td>${index + 1}</td><td>${escapeHtml(item.industry)}</td><td>${Math.round(item.score * 100)}%</td>
      <td>${escapeHtml(item.option.focus)}</td><td>${escapeHtml(INDUSTRY_ROLE_DETAILS[item.option.role].advantage)}</td>
      <td>${escapeHtml(INDUSTRY_ROLE_DETAILS[item.option.role].disadvantage)}</td></tr>`
    ).join("");
    $("#industryCertificate").innerHTML = `
      <div class="certificate-header">
        <span class="certificate-brand">${t("certificateBrand")}</span>
        <span class="non-official-stamp">${t("demoNotCertificate")}</span>
      </div>
      <h2>${t("certificateTitle")}</h2>
      <p>${t("certificateIntro")}</p>
      <dl class="certificate-details">
        <dt>${t("selectedProduct")}</dt><dd>${escapeHtml(currentComparison.product.name)}</dd>
        <dt>${t("sampleStandard")}</dt><dd>${escapeHtml(currentComparison.product.code)} · ${t("scheme" + currentComparison.product.scheme)}</dd>
        <dt>${t("topModelMatch")}</dt><dd>${escapeHtml(currentComparison.recommended)}</dd>
        <dt>${t("comparisonGenerated")}</dt><dd>${escapeHtml(issuedAt.toLocaleString(localeForLanguage[lang]))}</dd>
      </dl>
      <h3>${t("selectedIndustryDetails")}</h3>
      <div class="table-wrap"><table><thead><tr><th scope="col">${t("rank")}</th><th scope="col">${t("industry")}</th><th scope="col">${t("selectedModelMatch")}</th><th scope="col">${t("focus")}</th><th scope="col">${t("illustrativeAdvantage")}</th><th scope="col">${t("illustrativeTradeoff")}</th></tr></thead>
      <tbody>${comparisonRows}</tbody></table></div>
      <p><strong>${t("productChecks")}:</strong> ${escapeHtml(currentComparison.product.tests.join(", "))}</p>
      <aside class="certificate-disclaimer"><strong>${t("important")}</strong> ${t("certificateDisclaimer")}</aside>
      <p class="certificate-signoff">${t("certificateSignoff")}</p>`;
    $("#printIndustryCertificate").hidden = false;
    certificateVisible = true;
    if(scrollIntoView) $("#industryCertificate").scrollIntoView({ behavior:"smooth", block:"start" });
  }
  $("#generateIndustryCertificate").addEventListener("click", () => renderIndustryCertificate(true));
  window.addEventListener("languagechange", () => {
    renderProductIndustries();
  });
  $("#printIndustryCertificate").addEventListener("click", () => {
    document.body.classList.add("printing-industry-certificate");
    window.print();
  });
  window.addEventListener("afterprint", () => document.body.classList.remove("printing-industry-certificate"));
  renderProductIndustries();
}
function saveReminder(){
  const date = $("#reminderDate").value;
  if(!date){ $("#reminderStatus").textContent = t("chooseReminderDate"); return; }
  store.set("ms_reminder_" + $("#checkProduct").value, date);
  $("#reminderStatus").textContent = t("reminderSaved");
  checkReminder();
}
async function enableReminder(){
  if(!("Notification" in window)){ $("#reminderStatus").textContent = t("notificationsUnavailable"); return; }
  try{
    const permission = await Notification.requestPermission();
    $("#reminderStatus").textContent = permission === "granted" ? t("notificationsEnabled") : t("notificationsDenied");
    checkReminder();
  }catch(error){
    $("#reminderStatus").textContent = `${t("notificationsUnavailable")} ${error.message}`;
  }
}
function checkReminder(){
  const date = store.get("ms_reminder_" + $("#checkProduct").value, "");
  if(!date || date > new Date().toISOString().slice(0,10)) return;
  if("Notification" in window && Notification.permission === "granted"){
    const key = "ms_reminded_" + $("#checkProduct").value + "_" + date;
    if(!store.get(key, false)){
      new Notification("Manak Setu reminder", {body:t("reminderDue")});
      store.set(key, true);
    }
  }else $("#reminderStatus").textContent = t("reminderDue");
}

/* ---------------- Guided route wizard ---------------- */
function initProductComparison(){
  const first = $("#compareProductA");
  const second = $("#compareProductB");
  const timelineProduct = $("#timelineProduct");
  const timelineStart = $("#timelineStartDate");
  const readinessProduct = $("#toolsReadinessProduct");
  if(!first || !second) return;

  const options = PRODUCTS.map(p => `<option value="${p.id}">${p.name}</option>`).join("");
  first.innerHTML = options;
  second.innerHTML = options;
  if(timelineProduct){ timelineProduct.innerHTML = options; }
  if(readinessProduct){ readinessProduct.innerHTML = options; }
  first.value = PRODUCTS[0].id;
  second.value = PRODUCTS[1]?.id || PRODUCTS[0].id;
  if(timelineProduct){ timelineProduct.value = PRODUCTS[0].id; }
  if(readinessProduct){ readinessProduct.value = PRODUCTS[0].id; }
  if(timelineStart){ timelineStart.value = new Date(Date.now() + 86400000).toISOString().slice(0, 10); }

  const compare = () => {
    const a = PRODUCTS.find(item => item.id === first.value) || PRODUCTS[0];
    const b = PRODUCTS.find(item => item.id === second.value) || PRODUCTS[1] || PRODUCTS[0];
    if(a.id === b.id){
      $("#productComparisonResult").innerHTML = `<p class="small" role="status">${t("chooseTwo")}</p>`;
      return;
    }

    const rows = [
      [t("productLabel"), a.name, b.name],
      [t("applicableStandard"), a.code, b.code],
      [t("schemeLabel"), t("scheme" + a.scheme), t("scheme" + b.scheme)],
      [t("mandatoryInIndia"), a.mandatory ? t("yes") : t("no"), b.mandatory ? t("yes") : t("no")],
      [t("sectorLabel"), a.sector, b.sector],
      [t("keyTests"), a.tests.slice(0, 3).join(", "), b.tests.slice(0, 3).join(", ")],
      [t("typicalRoute"), SCHEME_INFO[a.scheme].time, SCHEME_INFO[b.scheme].time],
      [t("sampleDocumentation"), SCHEME_DOCS[a.scheme].slice(0, 2).join("; "), SCHEME_DOCS[b.scheme].slice(0, 2).join("; ")],
      [t("sampleLabsLabel"), labsFor(a).slice(0, 2).map(l => l.name).join(", ") || "N/A", labsFor(b).slice(0, 2).map(l => l.name).join(", ") || "N/A"]
    ];

    $("#productComparisonResult").innerHTML = `
      <div class="table-wrap"><table>
        <thead><tr><th scope="col">${t("compareLabel")}</th><th scope="col">${escapeHtml(a.name)}</th><th scope="col">${escapeHtml(b.name)}</th></tr></thead>
        <tbody>${rows.map(([label, firstValue, secondValue]) => `<tr><th scope="row">${escapeHtml(label)}</th><td>${escapeHtml(firstValue)}</td><td>${escapeHtml(secondValue)}</td></tr>`).join("")}</tbody>
      </table></div>
    `;
  };

  function buildTimeline(){
    const product = PRODUCTS.find(item => item.id === timelineProduct.value) || PRODUCTS[0];
    const start = timelineStart.value ? new Date(timelineStart.value + "T00:00:00") : new Date();
    if(Number.isNaN(start.getTime())){
      $("#timelinePlannerResult").innerHTML = `<p class="small" role="status">${t("validStartDate")}</p>`;
      return;
    }

    const baseDays = product.scheme === "CRS" ? [5, 12, 18, 26, 34, 42] : [7, 15, 24, 36, 48, 63];
    const stages = TIMELINE_STAGE_KEYS.map(key => t(key));

    const rows = stages.map((stage, index) => {
      const date = new Date(start);
      date.setDate(date.getDate() + baseDays[index]);
      return { stage, date };
    });

    $("#timelinePlannerResult").innerHTML = `
      <h4>${escapeHtml(product.name)} · ${escapeHtml(product.code)}</h4>
      <div class="table-wrap"><table>
        <thead><tr><th scope="col">${t("timelineStep")}</th><th scope="col">${t("targetDate")}</th></tr></thead>
        <tbody>${rows.map((item, idx) => `<tr><th scope="row">${escapeHtml(item.stage)}</th><td>${escapeHtml(item.date.toLocaleDateString(localeForLanguage[lang], { day:"2-digit", month:"short", year:"numeric" }))}</td></tr>`).join("")}</tbody>
      </table></div>
      <p class="small">${t("timelineEstimate")}</p>
    `;
  }

  first.addEventListener("change", compare);
  second.addEventListener("change", compare);
  $("#compareProductsBtn").addEventListener("click", compare);
  if(timelineProduct){ timelineProduct.addEventListener("change", buildTimeline); }
  if(timelineStart){ timelineStart.addEventListener("change", buildTimeline); }
  $("#buildTimelineBtn").addEventListener("click", buildTimeline);
  if(readinessProduct){ readinessProduct.addEventListener("change", updateReadinessCheck); }
  window.addEventListener("languagechange", () => {
    compare();
    buildTimeline();
    updateReadinessCheck();
  });
  compare();
  buildTimeline();
  updateReadinessCheck();
}

function updateReadinessCheck(){
  const productSelect = $("#toolsReadinessProduct");
  if(!productSelect) return;

  const product = PRODUCTS.find(p => p.id === productSelect.value) || PRODUCTS[0];
  const questions = [...document.querySelectorAll("[data-readiness-item]")];
  const total = questions.length;
  let done = 0;

  questions.forEach(item => {
    if(item.checked) done += 1;
  });

  const score = Math.round((done / total) * 100);
  const scoreRing = $("#toolsReadinessRing");
  if(scoreRing){
    const angle = (score / 100) * 360;
    scoreRing.style.setProperty("--score-angle", `${angle}deg`);
  }

  const scoreText = $("#toolsReadinessScore");
  if(scoreText){ scoreText.textContent = `${score}%`; }

  const label = $("#toolsReadinessLabel");
  const summary = $("#toolsReadinessSummary");
  const advice = $("#toolsReadinessAdvice");

  if(label){
    label.textContent = score >= 80 ? t("readinessReady") : score >= 50 ? t("readinessAlmost") : t("readinessPrep");
  }

  if(summary){
    summary.textContent = format("toolsReadinessSummary", {
      product:product.name,
      scheme:t("scheme" + product.scheme)
    });
  }

  const messages = [
    score >= 80 ? t("adviceMapped") : t("adviceStart"),
    score >= 60 ? t("adviceDocsReady") : t("adviceGatherDocs"),
    score >= 40 ? t("adviceChecks") : t("adviceConfirm")
  ];

  if(advice){
    advice.innerHTML = messages.map(item => `<li>${item}</li>`).join("");
  }

  questions.forEach(item => {
    item.onchange = updateReadinessCheck;
  });
}

function initRenewalTracker(){
  const input = $("#renewalExpiryDate");
  const result = $("#renewalResult");
  if(!input || !result) return;

  const savedDate = store.get("ms_renewal_expiry", "");
  if(savedDate) input.value = savedDate;

  function update(){
    const value = input.value;
    result.classList.remove("renewal-green", "renewal-amber", "renewal-red");
    if(!value){
      result.textContent = t("expiryChoose");
      store.set("ms_renewal_expiry", "");
      return;
    }
    const [year, month, day] = value.split("-").map(Number);
    const expiry = new Date(year, month - 1, day);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const days = Math.ceil((expiry.getTime() - today.getTime()) / 86400000);
    if(!Number.isFinite(days)) return;
    if(days < 0){
      result.classList.add("renewal-red");
      result.textContent = format("expiryPast", {days:Math.abs(days), unit:t(Math.abs(days) === 1 ? "day" : "days")});
    }else if(days <= 30){
      result.classList.add("renewal-red");
      result.textContent = days === 0 ? t("expiryToday")
        : format("expirySoon", {days, unit:t(days === 1 ? "day" : "days")});
    }else if(days <= 90){
      result.classList.add("renewal-amber");
      result.textContent = format("expiryPlan", {days});
    }else{
      result.classList.add("renewal-green");
      result.textContent = format("expiryDays", {days});
    }
    store.set("ms_renewal_expiry", value);
  }
  input.addEventListener("input", update);
  window.addEventListener("languagechange", update);
  update();
}

function initWizard(){
  $("#wizardProduct").innerHTML = PRODUCTS.map(p => `<option value="${p.id}">${p.name}</option>`).join("");
  $("#wizardForm").addEventListener("submit", e => {
    e.preventDefault();
    const p = PRODUCTS.find(item => item.id === $("#wizardProduct").value);
    const foreign = $("#wizardOrigin").value === "foreign";
    const route = p.scheme === "CRS" ? t("schemeCRS") : t("schemeISI");
    const foreignNote = foreign ? `<li>${t("foreignManufacturerNote")}</li>` : "";
    const purpose = $("#wizardPurpose").value === "sell" ? t("purposeSellResult") : t("purposeExploreResult");
    $("#wizardResult").innerHTML = `<h3>${t("suggestedRoute")}: ${p.name}</h3><p>${purpose} ${t("suggestedRouteText")} <strong>${route}</strong> (${p.code}).</p><ul><li>${p.mandatory ? t("mandatoryCheck") : t("voluntaryCheck")}</li><li>${t("testProduct")}: ${p.tests.slice(0,3).join(", ")}</li><li>${t("prepareDocs")}: ${SCHEME_DOCS[p.scheme].slice(0,3).join(", ")}</li>${foreignNote}</ul><p class="small">${t("sampleDataNotice")} <a href="https://www.bis.gov.in/" target="_blank" rel="noopener noreferrer">${t("bisLink")}</a> · <a href="https://www.manakonline.in/" target="_blank" rel="noopener noreferrer">${t("bisApplicationPortal")}</a></p>`;
  });
}

/* ---------------- Labs tab ---------------- */
let renderLabs;
function initLabs(){
  const states = ["", ...new Set(LABS.map(l => l.state))];
  const types = ["", ...new Set(LABS.flatMap(l => l.types))];
  $("#labState").innerHTML = states.map(s => `<option value="${s}">${s || t("allStates")}</option>`).join("");
  $("#labType").innerHTML = types.map(s => `<option value="${s}">${s || t("allProductTypes")}</option>`).join("");
  renderLabs = () => {
    const s = $("#labState").value, ty = $("#labType").value;
    const rows = LABS.filter(l => (!s || l.state === s) && (!ty || l.types.includes(ty)));
    $("#labGrid").innerHTML = rows.map(l => {
      const index = LABS.indexOf(l);
      const detailsId = `lab-details-${index}`;
      return `<article class="lab">
        <button class="lab-trigger" type="button" aria-expanded="false" aria-controls="${detailsId}">
          <span class="lab-heading">${escapeHtml(l.name)}</span>
          <span class="lab-summary">${escapeHtml(l.city)}, ${escapeHtml(l.state)}</span>
          <span class="lab-summary">${l.types.map(escapeHtml).join(" · ")}</span>
          <span class="lab-toggle">${t("viewDetails")} <span aria-hidden="true">+</span></span>
        </button>
        <div class="lab-details" id="${detailsId}" hidden>
          <p><strong>${t("listedSampleCategories")}</strong><br>${l.types.map(escapeHtml).join(" · ")}</p>
          <p><strong>${t("sampleContact")}</strong><br><a href="mailto:${escapeHtml(l.contact)}">${escapeHtml(l.contact)}</a></p>
          <p>${t("labBookingNote")}</p>
          <p class="small">${t("labDemoNote")}</p>
        </div>
      </article>`;
    }).join("") || `<p>${t("noMatches")}</p>`;
  };
  $("#labState").onchange = renderLabs; $("#labType").onchange = renderLabs;
  $("#labGrid").addEventListener("click", event => {
    const button = event.target.closest(".lab-trigger");
    if(!button) return;
    const details = document.getElementById(button.getAttribute("aria-controls"));
    const expanded = button.getAttribute("aria-expanded") === "true";
    button.setAttribute("aria-expanded", String(!expanded));
    details.hidden = expanded;
    button.querySelector(".lab-toggle").innerHTML = expanded
      ? `${t("labToggle")} <span aria-hidden="true">+</span>`
      : `${t("labHide")} <span aria-hidden="true">−</span>`;
  });
  window.addEventListener("languagechange", renderLabs);
  renderLabs();
}

/* ---------------- Verify tab ---------------- */
function initVerify(){
  const run = () => {
    const key = $("#licInput").value.trim().toUpperCase();
    const r = LICENCES[key];
    $("#licResult").innerHTML = !key ? "" : r
      ? `<div class="res ${r.status === "Valid" ? "ok" : "bad"}"><strong>${r.status === "Valid" ? t("validLicence") : t("expiredLicence")}</strong>
         <p class="small">${t("sampleDataNotice")}</p><dl><dt>${t("holderLabel")}</dt><dd>${r.holder}</dd><dt>${t("productLabel")}</dt><dd>${r.product}</dd><dt>${t("standardLabel")}</dt><dd>${r.standard}</dd><dt>${t("locationLabel")}</dt><dd>${r.city}</dd><dt>${t("validTillLabel")}</dt><dd>${r.validTill}</dd></dl></div>`
      : `<div class="res bad"><strong>${t("noLicenceRecord")}</strong><p class="small">${t("checkNumber")}</p></div>`;
  };
  $("#licBtn").onclick = run;
  $("#licInput").addEventListener("keydown", e => { if(e.key === "Enter") run(); });
  window.addEventListener("languagechange", run);
}

/* ---------------- FAQ tab ---------------- */
function initFaq(){
  renderFaq = () => {
    const faqs = {hi:FAQS_HI, kn:FAQS_KN, ta:FAQS_TA, te:FAQS_TE}[lang] || FAQS;
    $("#faqList").innerHTML = faqs.map((f,i) => `<div class="faq-item"><button aria-expanded="false">${f.q}<span aria-hidden="true">+</span></button><div class="a">${f.a}</div></div>`).join("");
  };
  renderFaq();
  $("#faqList").addEventListener("click", e => {
    const item = e.target.closest(".faq-item"); if(!item || !e.target.closest("button")) return;
    item.classList.toggle("open");
    item.querySelector("button").setAttribute("aria-expanded", item.classList.contains("open"));
    item.querySelector("span").textContent = item.classList.contains("open") ? "–" : "+";
  });
}

/* ---------------- Compliance meter ---------------- */
function initReadinessMeter(){
  const productSelect = $("#meterProduct");
  const goalSelect = $("#meterGoal");
  if(!productSelect || !goalSelect) return;

  productSelect.innerHTML = PRODUCTS.map(p => `<option value="${p.id}">${p.name}</option>`).join("");

  const routeText = (product, goal) => {
    if(goal === "sell") return t(product.mandatory ? "mandatoryRouteLikely" : "voluntaryRouteTrust");
    if(goal === "export") return t("importExportReview");
    return t("earlyRouteReview");
  };

  const checklistFor = (product, goal) => {
    const base = [
      format("meterCheckStandard", {product:product.name}),
      t("meterCheckScheme"),
      t("meterGatherDocs")
    ];
    if(goal === "sell") base.push(t(product.mandatory ? "meterMandatory" : "meterVoluntary"));
    if(goal === "export") base.push(t("meterExport"));
    if(goal === "check") base.push(t("meterCheckLab"));
    return base;
  };

  const update = () => {
    const product = PRODUCTS.find(p => p.id === productSelect.value) || PRODUCTS[0];
    const goal = goalSelect.value;
    let score = product.mandatory ? 78 : 56;
    if(goal === "sell") score += 14;
    if(goal === "export") score += 6;
    if(goal === "check") score -= 10;
    if(product.scheme === "CRS") score += 8;
    if(product.scheme === "Voluntary") score -= 8;
    score = Math.max(16, Math.min(96, score));

    const angle = (score / 100) * 360;
    const ring = $("#scoreRing");
    ring.style.setProperty("--score-angle", `${angle}deg`);
    $("#readinessScore").textContent = `${score}%`;
    $("#meterRoute").textContent = routeText(product, goal);
    $("#meterSummary").textContent = format("productRouteSummary", {
      product:product.name,
      scheme:t("scheme" + product.scheme),
      status:t(product.mandatory ? "likelyMandatoryPath" : "optionalTrustPath")
    });
    $("#meterChecklist").innerHTML = checklistFor(product, goal).map(item => `<li>${item}</li>`).join("");
  };

  productSelect.onchange = update;
  goalSelect.onchange = update;
  window.addEventListener("languagechange", update);
  update();
}

/* ---------------- Boot ---------------- */
$("#statProducts").textContent = PRODUCTS.length;
$("#statLabs").textContent = LABS.length;
applyLang(lang);
initChecklist();
initLabs();
initVerify();
initFaq();
initProductComparison();
initRenewalTracker();
initWizard();
initIndustry();
initChat();
initReadinessMeter();

/* ---------------- Learn tab ---------------- */
function initLearn(){
  $("#playDemo").onclick = () => {
    showTab("assistant");
    ["LED bulb", "documents", "labs", "how long"].forEach((q, i) => setTimeout(() => ask(q), i * 2200));
  };
  $("#openCheck").onclick = () => showTab("checklist");

  const renderLearnRoute = () => {
    const who = $("#wzWho").value, type = $("#wzType").value;
    let html;
    if(who === "consumer"){
      html = `<b>${t("routeConsumer")}</b> ${t("routeConsumerNext")}`;
    } else if(type === "elec"){
      html = `<b>${t("routeCrs")}</b>
        <ol><li>${t("routeTest")}</li><li>${t("routeApply")}</li>
        <li>${who === "importer" ? t("routeImporter") : t("routeRegistration")}</li>
        <li>${t("routeShowNumber")}</li></ol>`;
    } else if(type === "other"){
      html = `<b>${t("routeIsi")}</b>
        <ol><li>${t("routeFindCode")}</li><li>${t("routeApplyIsi")}</li>
        <li>${t("routeInspect")}</li><li>${t("routeLicence")}</li></ol>
        ${who === "importer" ? `<p class="small">${t("routeImportNote")}</p>` : ""}`;
    } else {
      html = `<b>${t("routeUnsure")}</b> ${t("routeUnsureText")}`;
    }
    $("#wzResult").innerHTML = `<div class="res">${html}<p class="small">${t("simplifiedGuidance")}</p></div>`;
  };
  $("#wzBtn").onclick = renderLearnRoute;

  const renderGl = () => {
    const q = $("#glSearch").value.toLowerCase();
    $("#glList").innerHTML = GLOSSARY.filter(g => (g.term + g.full + g.meaning).toLowerCase().includes(q))
      .map(g => `<div class="gl"><b>${g.term}</b> <span class="small">${g.full}</span><p>${g.meaning}</p></div>`).join("")
      || `<p class="small">${t("glossaryNoMatch")}</p>`;
  };
  $("#glSearch").addEventListener("input", renderGl);
  window.addEventListener("languagechange", () => {
    renderGl();
    if($("#wzResult").innerHTML) renderLearnRoute();
  });
  renderGl();
}
initLearn();

