const STORAGE_KEY = "smartNotesPro.notes.v1";
const THEME_KEY = "smartNotesPro.theme";
const $ = (selector) => document.querySelector(selector);

let notes = loadNotes();
let activeFilter = "all";
let editingId = null;
let toastTimer;

const grid = $("#notesGrid");
const modal = $("#noteModal");
const form = $("#noteForm");
const searchInput = $("#searchInput");
const sortSelect = $("#sortSelect");

function loadNotes() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
    return Array.isArray(saved) ? saved : [];
  } catch (error) {
    console.warn("Could not read saved notes:", error);
    return [];
  }
}
function persist() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(notes));
  updateCounts();
}
function uid() {
  return window.crypto?.randomUUID?.() || `note-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}
function escapeHTML(value = "") {
  return String(value).replace(/[&<>"']/g, char => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[char]));
}
function plainText(markdown = "") {
  return markdown.replace(/```[\s\S]*?```/g, " ").replace(/!\[([^\]]*)\]\([^)]+\)/g, "$1")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1").replace(/[#>*_`~\-]/g, " ")
    .replace(/\s+/g, " ").trim();
}
function makeSummary(content) {
  const text = plainText(content);
  if (!text) return "A fresh thought, ready to grow.";
  const sentences = text.match(/[^.!?]+[.!?]?/g) || [text];
  let summary = sentences.slice(0, 2).join(" ").trim();
  if (summary.length > 145) summary = summary.slice(0, 142).trimEnd() + "...";
  return summary;
}
const stopWords = new Set("about after again also and are because been before being between both but can could did does doing down each from have here how into its just like made make more most much need not now only other our out over said same should some such than that the their them then there these they this those through time too under use very was were what when where which while will with would your you".split(" "));
function makeTags(title, content) {
  const words = `${title} ${plainText(content)}`.toLowerCase().match(/[a-z0-9]{3,}/g) || [];
  const counts = {};
  words.forEach(word => { if (!stopWords.has(word) && !/^\d+$/.test(word)) counts[word] = (counts[word] || 0) + 1; });
  return Object.entries(counts).sort((a,b) => b[1]-a[1] || a[0].localeCompare(b[0])).slice(0,3).map(([word]) => `#${word}`);
}
function detectMood(text) {
  const value = text.toLowerCase();
  const moods = [
    {name:"Positive", emoji:"☀️", words:["happy","excited","great","good","love","success","proud","win","joy","grateful","awesome"]},
    {name:"Focused", emoji:"🎯", words:["plan","goal","work","task","project","study","focus","deadline","learn","build"]},
    {name:"Reflective", emoji:"🌙", words:["think","remember","maybe","wonder","reflect","journal","memory","feel","life"]},
    {name:"Stressed", emoji:"🌧️", words:["stress","worried","anxious","tired","overwhelmed","problem","urgent","difficult","fear"]},
    {name:"Creative", emoji:"💡", words:["idea","create","design","imagine","story","concept","inspire","creative","brainstorm"]}
  ];
  let best = {name:"Neutral",emoji:"☁️",score:0};
  moods.forEach(mood => {
    const score = mood.words.reduce((sum, word) => sum + (value.match(new RegExp(`\\b${word}\\b`, "g")) || []).length, 0);
    if (score > best.score) best = {...mood,score};
  });
  return {name:best.name,emoji:best.emoji};
}
function enrichNote(title, content) {
  return {summary:makeSummary(content),tags:makeTags(title,content),mood:detectMood(`${title} ${content}`)};
}
function formatDate(timestamp) {
  return new Intl.DateTimeFormat(undefined,{month:"short",day:"numeric",year:"numeric"}).format(new Date(timestamp));
}
function highlight(text, query) {
  const safe = escapeHTML(text);
  if (!query.trim()) return safe;
  const terms = query.trim().split(/\s+/).filter(Boolean).sort((a,b)=>b.length-a.length);
  if (!terms.length) return safe;
  const pattern = new RegExp(`(${terms.map(t=>t.replace(/[.*+?^${}()|[\]\\]/g,"\\$&")).join("|")})`, "gi");
  return safe.replace(pattern, '<mark class="highlight">$1</mark>');
}
function markdownToHTML(markdown, query = "") {
  // Escape first, then apply a deliberately small, safe Markdown subset.
  let html = escapeHTML(markdown);
  html = html.replace(/^### (.+)$/gm,"<strong>$1</strong>")
    .replace(/^## (.+)$/gm,"<strong>$1</strong>")
    .replace(/^# (.+)$/gm,"<strong>$1</strong>")
    .replace(/\*\*(.+?)\*\*/g,"<strong>$1</strong>")
    .replace(/\*(.+?)\*/g,"<em>$1</em>")
    .replace(/`([^`]+)`/g,"<code>$1</code>")
    .replace(/^- (.+)$/gm,"• $1")
    .replace(/\n/g,"<br>");
  if (query.trim()) {
    const terms = query.trim().split(/\s+/).filter(Boolean).sort((a,b)=>b.length-a.length);
    const regex = new RegExp(`(${terms.map(t=>t.replace(/[.*+?^${}()|[\]\\]/g,"\\$&")).join("|")})`,"gi");
    // Avoid inserting marks inside HTML tags.
    html = html.split(/(<[^>]+>)/g).map(part => part.startsWith("<") ? part : part.replace(regex,'<mark class="highlight">$1</mark>')).join("");
  }
  return html;
}
function updateCounts() {
  $("#allCount").textContent = notes.length;
  $("#pinnedCount").textContent = notes.filter(n=>n.pinned).length;
  $("#headingCount").textContent = notes.length;
}
function getVisibleNotes() {
  const query = searchInput.value.trim().toLowerCase();
  let result = [...notes];
  if (activeFilter === "pinned") result = result.filter(n=>n.pinned);
  else if (["work","personal","ideas","study"].includes(activeFilter)) result = result.filter(n=>n.category===activeFilter);
  if (query) result = result.filter(n => `${n.title} ${n.content} ${(n.tags||[]).join(" ")} ${n.summary||""}`.toLowerCase().includes(query));
  result.sort((a,b) => {
    if (!!a.pinned !== !!b.pinned) return a.pinned ? -1 : 1;
    return sortSelect.value === "oldest" ? a.createdAt-b.createdAt : b.createdAt-a.createdAt;
  });
  return result;
}
function tagToneIndex(tag) {
  let hash = 0;
  for (let i = 0; i < tag.length; i += 1) {
    hash = (hash * 31 + tag.charCodeAt(i)) >>> 0;
  }
  return hash % 6;
}
function render() {
  updateCounts();
  const visible = getVisibleNotes();
  const query = searchInput.value.trim();
  const labels = {all:"All notes",pinned:"Pinned notes",work:"Work",personal:"Personal",ideas:"Ideas",study:"Study"};
  const label = labels[activeFilter] || "All notes";
  $("#breadcrumbLabel").textContent = label;
  $("#notesHeading").innerHTML = `${escapeHTML(label)} <span id="headingCount">${visible.length}</span>`;
  $("#notesSubheading").textContent = query ? `Showing matches for “${escapeHTML(query)}”.` : "Your thoughts, all in one place.";
  grid.innerHTML = visible.map(note => {
    const mood = note.mood || {name:"Neutral",emoji:"☁️"};
    const tags = (note.tags || []).map(tag=>`<span class="tag tag-tone-${tagToneIndex(tag)}">${highlight(tag,query)}</span>`).join("");
    const excerpt = plainText(note.content);
    return `<article class="note-card" style="--card-glow:${note.category==="work"?"#38bdf8":note.category==="study"?"#f6c445":note.category==="ideas"?"#a59ef4":note.category==="personal"?"#f39c7d":"#5eead4"}">
      <div class="card-top"><span class="category-pill ${escapeHTML(note.category)}">${escapeHTML(note.category)}</span>
      <div class="card-actions"><button class="mini-action ${note.pinned?"pinned":""}" data-action="pin" data-id="${escapeHTML(note.id)}" title="${note.pinned?"Unpin":"Pin"} note" aria-label="Toggle pin">${note.pinned?"◆":"⌑"}</button>
      <button class="mini-action" data-action="edit" data-id="${escapeHTML(note.id)}" title="Edit note" aria-label="Edit note">✎</button>
      <button class="mini-action" data-action="delete" data-id="${escapeHTML(note.id)}" title="Delete note" aria-label="Delete note">×</button></div></div>
      <h3>${highlight(note.title,query)}</h3>
      <p class="note-excerpt">${highlight(excerpt,query)}</p>
      <div class="note-summary"><strong>✧ Summary</strong> ${highlight(note.summary||makeSummary(note.content),query)}</div>
      <div class="card-tags">${tags || '<span class="tag">#new-note</span>'}</div>
      <div class="card-footer"><span>${formatDate(note.updatedAt || note.createdAt)}</span><span class="mood">${mood.emoji} ${escapeHTML(mood.name)}</span></div>
    </article>`;
  }).join("");
  const empty = visible.length === 0;
  $("#emptyState").hidden = !empty;
  grid.hidden = empty;
  if (empty) {
    const searching = !!query;
    $("#emptyTitle").textContent = searching ? "No matching notes." : "Your canvas is waiting.";
    $("#emptyMessage").textContent = searching ? "Try another keyword or clear your search." : "Create your first note and let the ideas flow.";
    $("#emptyCreateBtn").hidden = searching;
  }
}
function openModal(note = null) {
  editingId = note?.id || null;
  $("#modalTitle").textContent = note ? "Edit your note" : "Create a note";
  $("#saveNoteBtn").innerHTML = note ? "Update note <span>→</span>" : "Save note <span>→</span>";
  $("#noteTitle").value = note?.title || "";
  $("#noteContent").value = note?.content || "";
  $("#noteCategory").value = note?.category || "personal";
  $("#notePinned").checked = !!note?.pinned;
  updateCharCount();
  modal.hidden = false;
  document.body.style.overflow = "hidden";
  setTimeout(()=>$("#noteTitle").focus(),50);
}
function closeModal() {
  modal.hidden = true;
  document.body.style.overflow = "";
  form.reset();
  editingId = null;
}
function updateCharCount() { $("#charCount").textContent = `${$("#noteContent").value.length} characters`; }
function showToast(message) {
  const toast = $("#toast");
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(()=>toast.classList.remove("show"),2300);
}
function downloadFile(filename, content, type) {
  const blob = new Blob([content],{type});
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url; link.download = filename; document.body.appendChild(link); link.click(); link.remove();
  URL.revokeObjectURL(url);
}
function exportJSON() {
  downloadFile("smart-notes-backup.json",JSON.stringify(notes,null,2),"application/json");
  showToast("Your JSON backup is ready.");
}
function exportTXT() {
  const text = notes.map(n=>`# ${n.title}\nCategory: ${n.category} | ${n.pinned?"Pinned | ":""}Mood: ${n.mood?.name||"Neutral"}\nCreated: ${formatDate(n.createdAt)}\nSummary: ${n.summary||makeSummary(n.content)}\nTags: ${(n.tags||[]).join(", ")}\n\n${n.content}\n\n${"—".repeat(45)}`).join("\n\n");
  downloadFile("smart-notes-export.txt",text,"text/plain;charset=utf-8");
  showToast("Your TXT export is ready.");
}

$("#createNoteBtn").addEventListener("click",()=>openModal());
$("#mobileCreateBtn").addEventListener("click",()=>openModal());
$("#emptyCreateBtn").addEventListener("click",()=>openModal());
$("#closeModalBtn").addEventListener("click",closeModal);
$("#cancelModalBtn").addEventListener("click",closeModal);
modal.addEventListener("click",e=>{if(e.target===modal)closeModal();});
document.addEventListener("keydown",e=>{
  if(e.key==="Escape"&&!modal.hidden)closeModal();
  if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==="k"){e.preventDefault();searchInput.focus();}
});
$("#noteContent").addEventListener("input",updateCharCount);
searchInput.addEventListener("input",render);
sortSelect.addEventListener("change",render);
$("#exportJsonBtn").addEventListener("click",exportJSON);
$("#exportTxtBtn").addEventListener("click",exportTXT);

document.querySelectorAll(".nav-item[data-filter]").forEach(button=>{
  button.addEventListener("click",()=>{
    activeFilter=button.dataset.filter;
    document.querySelectorAll(".nav-item[data-filter]").forEach(item=>item.classList.toggle("active",item===button));
    render();
  });
});
grid.addEventListener("click",e=>{
  const button=e.target.closest("button[data-action]");
  if(!button)return;
  const {action,id}=button.dataset;
  const note=notes.find(n=>n.id===id);
  if(!note)return;
  if(action==="pin"){
    note.pinned=!note.pinned;note.updatedAt=Date.now();persist();render();showToast(note.pinned?"Note pinned to the top.":"Note unpinned.");
  }else if(action==="edit")openModal(note);
  else if(action==="delete"){
    if(confirm(`Delete “${note.title}”? This cannot be undone.`)){
      notes=notes.filter(n=>n.id!==id);persist();render();showToast("Note deleted.");
    }
  }
});
form.addEventListener("submit",e=>{
  e.preventDefault();
  const title=$("#noteTitle").value.trim();
  const content=$("#noteContent").value.trim();
  if(!title||!content){showToast("Please add a title and some note content.");return;}
  const now=Date.now();
  if(editingId){
    const index=notes.findIndex(n=>n.id===editingId);
    if(index!==-1){
      const old=notes[index];
      notes[index]={...old,title,content,category:$("#noteCategory").value,pinned:$("#notePinned").checked,updatedAt:now,...enrichNote(title,content)};
    }
    showToast("Your note has been updated.");
  }else{
    notes.push({id:uid(),title,content,category:$("#noteCategory").value,pinned:$("#notePinned").checked,createdAt:now,updatedAt:now,...enrichNote(title,content)});
    showToast("Note saved with smart insights ✨");
  }
  persist();closeModal();render();
});

$("#themeToggle").addEventListener("click",()=>{
  document.body.classList.toggle("light");
  localStorage.setItem(THEME_KEY,document.body.classList.contains("light")?"light":"dark");
});
if(localStorage.getItem(THEME_KEY)==="light")document.body.classList.add("light");

// Seed a few editable examples on first launch so the interface is immediately useful.
if(!localStorage.getItem(STORAGE_KEY)){
  const now=Date.now();
  notes=[
    {id:uid(),title:"Plan the week ahead",content:"- Finish the portfolio homepage\n- Review the project milestones\n- Make time to learn something new\n\nSmall, consistent steps make a big difference.",category:"work",pinned:true,createdAt:now-3600000,updatedAt:now-3600000,...enrichNote("Plan the week ahead","Finish the portfolio homepage. Review the project milestones. Make time to learn something new. Small, consistent steps make a big difference.")},
    {id:uid(),title:"A little idea journal",content:"What if a notes app could turn scattered thoughts into useful next steps? Explore a calm interface, quick capture, and helpful smart summaries.",category:"ideas",pinned:false,createdAt:now-86400000,updatedAt:now-86400000,...enrichNote("A little idea journal","What if a notes app could turn scattered thoughts into useful next steps? Explore a calm interface, quick capture, and helpful smart summaries.")},
    {id:uid(),title:"Things worth remembering",content:"Grateful for the people who make ordinary days feel special. Keep noticing the small wins, stay curious, and enjoy the process.",category:"personal",pinned:false,createdAt:now-172800000,updatedAt:now-172800000,...enrichNote("Things worth remembering","Grateful for the people who make ordinary days feel special. Keep noticing the small wins, stay curious, and enjoy the process.")}
  ];
  persist();
}
updateCounts();
render();
