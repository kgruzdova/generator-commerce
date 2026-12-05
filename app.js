"use strict";

const form = document.querySelector("#proposal-form");
const rowsRoot = document.querySelector("#work-rows");
const stageRowsRoot = document.querySelector("#stage-rows");
const documentRoot = document.querySelector("#document");
const documentTemplate = [...documentRoot.childNodes].map(node => node.cloneNode(true));
const formatMoney = new Intl.NumberFormat("ru-RU", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const formatInteger = new Intl.NumberFormat("ru-RU");
let rowId = 0;
const workPresets = [
  { code: "WEB-01", name: "Разработка лендинга до 7 блоков: структура, дизайн, вёрстка и адаптация", unit: "проект", price: "32000" },
  { code: "WEB-02", name: "Форма заявки с передачей сообщения на email заказчика", unit: "форма", price: "6000" },
  { code: "WEB-03", name: "Анимированная графика в одном блоке лендинга", unit: "блок", price: "4000" },
  { code: "WEB-04", name: "Дополнительный информационный блок сверх 7 блоков", unit: "блок", price: "3000" },
  { code: "WEB-05", name: "Подготовка текстов для лендинга до 7 блоков", unit: "комплект", price: "7000" }
];

function rubles(cents) { return `${formatMoney.format(cents / 100)} ₽`; }
function fitWorkTextareas() {
  rowsRoot.querySelectorAll(".work-row textarea").forEach(textarea => {
    textarea.style.height = "auto";
    textarea.style.height = `${textarea.scrollHeight}px`;
  });
}
function centsFromPrice(value) {
  const normalized = value.trim().replace(/\s/g, "").replace(",", ".");
  if (!/^(?:\d+)(?:\.\d{1,2})?$/.test(normalized)) return null;
  const [whole, fraction = ""] = normalized.split(".");
  const cents = Number(whole) * 100 + Number((fraction + "00").slice(0, 2));
  return Number.isSafeInteger(cents) && cents <= 100_000_000 ? cents : null;
}
function setError(fieldName, message) {
  const wrapper = document.querySelector(`[data-field="${fieldName}"]`);
  if (!wrapper) return;
  wrapper.classList.toggle("invalid", Boolean(message));
  const error = wrapper.querySelector(".error");
  error.textContent = message || "";
  const control = wrapper.querySelector("input, textarea");
  if (message) control.setAttribute("aria-invalid", "true");
  else control.removeAttribute("aria-invalid");
}
function clearErrors() {
  document.querySelectorAll(".field").forEach(field => {
    field.classList.remove("invalid"); field.querySelector(".error").textContent = "";
    field.querySelector("input, textarea").removeAttribute("aria-invalid");
  });
  document.querySelector("#works-error").textContent = "";
}
function localDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(year, month - 1, day);
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) return null;
  return date;
}
function dateRu(value) {
  const date = localDate(value);
  return date ? new Intl.DateTimeFormat("ru-RU", { day: "2-digit", month: "2-digit", year: "numeric" }).format(date) : "";
}
function createRow(item = {}) {
  const id = ++rowId;
  const row = document.createElement("div");
  row.className = "work-row";
  row.dataset.rowId = String(id);
  const fields = [
    ["name", "Наименование работы", item.name || "", "text"],
    ["description", "Описание работы", item.description || "", "text"],
    ["unit", "Единица измерения", item.unit || "", "text"],
    ["quantity", "Количество, целое число от 1 до 1000", item.quantity ?? "", "number"],
    ["price", "Цена за единицу в рублях, до двух знаков после запятой", item.price ?? "", "text"]
  ];
  for (const [key, label, value, type] of fields) {
    const input = document.createElement(["name", "description", "unit"].includes(key) ? "textarea" : "input");
    if (input.tagName === "TEXTAREA") { input.rows = 1; input.addEventListener("input", fitWorkTextareas); }
    else input.type = type;
    input.dataset.key = key; input.setAttribute("aria-label", label); input.placeholder = key === "quantity" ? "1" : key === "price" ? "0,00" : key === "unit" ? "ед." : key === "description" ? "Описание (необязательно)" : label;
    if (key === "quantity") { input.min = "1"; input.max = "1000"; input.step = "1"; }
    if (key === "price") { input.inputMode = "decimal"; }
    input.value = value;
    const cell = document.createElement("div"); cell.className = "work-cell";
    if (key === "name") {
      const preset = document.createElement("select"); preset.className = "work-preset"; preset.setAttribute("aria-label", "Выбрать готовый пример наименования работы");
      const emptyOption = document.createElement("option"); emptyOption.value = ""; emptyOption.textContent = "Выбрать пример…"; preset.append(emptyOption);
      workPresets.forEach((entry, index) => { const option = document.createElement("option"); option.value = String(index); option.textContent = `${entry.code} · ${entry.name}`; preset.append(option); });
      preset.addEventListener("change", () => {
        const entry = workPresets[Number(preset.value)];
        if (!entry) return;
        input.value = entry.name;
        row.querySelector('[data-key="unit"]').value = entry.unit;
        row.querySelector('[data-key="price"]').value = entry.price;
        preset.value = "";
        input.dispatchEvent(new Event("input", { bubbles: true }));
        row.querySelector('[data-key="unit"]').dispatchEvent(new Event("input", { bubbles: true }));
      });
      cell.append(preset);
    }
    cell.append(input);
    const error = document.createElement("small"); error.className = "row-error"; error.setAttribute("aria-live", "polite"); cell.append(error);
    row.append(cell);
  }
  const subtotal = document.createElement("output"); subtotal.className = "work-subtotal"; subtotal.textContent = "—"; subtotal.setAttribute("aria-label", "Сумма работы"); row.append(subtotal);
  const remove = document.createElement("button"); remove.type = "button"; remove.className = "remove-work"; remove.textContent = "×"; remove.setAttribute("aria-label", "Удалить работу"); remove.addEventListener("click", () => { row.remove(); updateTotal(); }); row.append(remove);
  row.addEventListener("input", updateTotal);
  rowsRoot.append(row);
  fitWorkTextareas();
}
function createStageRow(item = {}) {
  const row = document.createElement("div"); row.className = "stage-row";
  for (const [key, label, value, placeholder] of [
    ["name", "Этап", item.name || "", "Название этапа"],
    ["result", "Результат", item.result || "", "Результат этапа"],
    ["duration", "Срок этапа", item.duration || "", "Например, 2 рабочих дня"]
  ]) {
    const control = document.createElement("textarea");
    control.setAttribute("aria-label", label); control.placeholder = placeholder; control.dataset.stageKey = key; control.rows = 2;
    control.value = value; row.append(control);
  }
  const remove = document.createElement("button"); remove.type = "button"; remove.className = "remove-work"; remove.textContent = "×"; remove.setAttribute("aria-label", "Удалить этап"); remove.addEventListener("click", () => row.remove()); row.append(remove);
  const error = document.createElement("small"); error.className = "stage-error error"; error.setAttribute("aria-live", "polite"); row.append(error);
  stageRowsRoot.append(row);
}
function getStages() {
  return [...stageRowsRoot.querySelectorAll(".stage-row")].map((row, index) => {
    const stage = Object.fromEntries(["name", "result", "duration"].map(key => [key, row.querySelector(`[data-stage-key="${key}"]`).value.trim()]));
    const error = !stage.name || !stage.result || !stage.duration ? `Заполните этап, результат и срок в строке ${index + 1}.` : "";
    row.querySelector(".stage-error").textContent = error;
    return { ...stage, error };
  });
}
window.addEventListener("resize", fitWorkTextareas);
function getWorkRows() {
  return [...rowsRoot.querySelectorAll(".work-row")].map((row, index) => {
    const value = key => row.querySelector(`[data-key="${key}"]`).value.trim();
    const name = value("name"), description = value("description"), unit = value("unit"), quantityText = value("quantity"), priceText = value("price");
    const quantity = /^\d+$/.test(quantityText) ? Number(quantityText) : null;
    const priceCents = centsFromPrice(priceText);
    const errors = [];
    const messages = {
      name: !name ? "Укажите наименование." : "",
      unit: !unit ? "Укажите единицу измерения." : "",
      quantity: quantity === null || quantity < 1 || quantity > 1000 ? "Целое число от 1 до 1000." : "",
      price: priceCents === null ? "Цена от 0 до 1 000 000 ₽, максимум 2 знака после запятой." : ""
    };
    for (const [key, message] of Object.entries(messages)) {
      const cell = row.querySelector(`[data-key="${key}"]`).parentElement;
      cell.querySelector(".row-error").textContent = message;
      row.querySelector(`[data-key="${key}"]`).setAttribute("aria-invalid", String(Boolean(message)));
      if (!message) row.querySelector(`[data-key="${key}"]`).removeAttribute("aria-invalid");
    }
    for (const [key, message] of Object.entries(messages)) if (message) errors.push(`Строка ${index + 1}: ${message}`);
    const subtotal = quantity !== null && quantity >= 1 && quantity <= 1000 && priceCents !== null ? quantity * priceCents : null;
    row.querySelector(".work-subtotal").textContent = subtotal === null ? "—" : rubles(subtotal);
    return { name, description, unit, quantity, priceCents, subtotal, errors };
  });
}
function updateTotal() {
  const rows = getWorkRows();
  const total = rows.reduce((sum, row) => sum + (row.subtotal ?? 0), 0);
  document.querySelector("#form-total").textContent = rubles(total);
}
function validText(name, label, required = true) {
  const input = document.querySelector(`#${name}`);
  const value = input.value.trim();
  if (required && !value) { setError(name, `Заполните поле «${label}».`); return null; }
  if (["task", "solution", "conditions"].includes(name) && input.value.length > 10000) { setError(name, "Максимум 10 000 символов. Сократите текст перед формированием."); return null; }
  setError(name, "");
  return value;
}
function putText(root, id, value) { root.querySelector(`#${id}`).textContent = value; }
function putParagraphs(root, id, value) {
  const target = root.querySelector(`#${id}`);
  target.replaceChildren();
  value.split(/\r?\n/).forEach((paragraph, index) => {
    if (index) target.append(document.createElement("br"));
    target.append(document.createTextNode(paragraph));
  });
}
function pageHasOverflow(page) { return page.body.scrollHeight > page.body.clientHeight + 1; }
function stripIds(node) { node.removeAttribute?.("id"); node.querySelectorAll?.("[id]").forEach(child => child.removeAttribute("id")); return node; }
function textWithBreaks(node) {
  return [...node.childNodes].map(child => {
    if (child.nodeName === "BR") return "\n";
    const text = child.textContent || "";
    return child.nodeName === "P" ? `${text}\n\n` : text;
  }).join("").trimEnd();
}
function proseTokens(value) {
  const tokens = [];
  for (const part of value.match(/\s+|\S+/g) || []) {
    if (/^\s+$/.test(part)) tokens.push(part);
    else for (let offset = 0; offset < part.length; offset += 80) tokens.push(part.slice(offset, offset + 80));
  }
  return tokens;
}
function scaleDocumentPages() {
  if (window.matchMedia("print").matches) return;
  documentRoot.querySelectorAll(".doc-page-stage").forEach(stage => {
    const page = stage.querySelector(".doc-page");
    if (!page) return;
    const scale = Math.min(1, stage.clientWidth / page.offsetWidth);
    stage.style.setProperty("--page-scale", String(scale));
    stage.style.height = `${page.offsetHeight * scale}px`;
  });
}
window.addEventListener("resize", scaleDocumentPages);
function paginateDocument(source) {
  documentRoot.replaceChildren();
  documentRoot.hidden = false;
  const pages = [];
  function makePage() {
    const stage = document.createElement("div"); stage.className = "doc-page-stage";
    const sheet = document.createElement("section"); sheet.className = "doc-page"; sheet.setAttribute("aria-label", "Страница предложения");
    const body = document.createElement("div"); body.className = "doc-page-body";
    const counter = document.createElement("div"); counter.className = "doc-page-counter";
    sheet.append(body, counter); stage.append(sheet); documentRoot.append(stage);
    const page = { stage, sheet, body, counter }; pages.push(page); return page;
  }
  let current = makePage();
  function nextPage() { current = makePage(); return current; }
  function addBlock(node) {
    current.body.append(node);
    if (!pageHasOverflow(current)) return;
    node.remove();
    if (current.body.childElementCount) nextPage();
    current.body.append(node);
    if (!pageHasOverflow(current)) return;
    node.remove();
    if (node.matches?.(".doc-section .doc-prose") || node.querySelector?.(".doc-prose")) splitProseSection(node);
    else { current.body.append(node); }
  }
  function splitProseSection(section) {
    const originalProse = section.querySelector(".doc-prose");
    if (!originalProse) { current.body.append(section); return; }
    const rawText = textWithBreaks(originalProse);
    const tokens = proseTokens(rawText);
    let part = stripIds(section.cloneNode(true));
    let prose = part.querySelector(".doc-prose");
    prose.replaceChildren(document.createTextNode(""));
    let textNode = prose.firstChild;
    if (current.body.childElementCount && pageHasOverflow(current)) nextPage();
    current.body.append(part);
    let filled = false;
    for (const token of tokens) {
      const previous = textNode.data;
      textNode.data += token;
      if (pageHasOverflow(current) && previous.trim()) {
        textNode.data = previous;
        nextPage();
        part = stripIds(section.cloneNode(true));
        prose = part.querySelector(".doc-prose"); prose.replaceChildren(document.createTextNode("")); textNode = prose.firstChild;
        current.body.append(part);
        textNode.data = token.replace(/^\s+/, "");
      }
      filled = filled || Boolean(textNode.data.trim());
    }
    if (!filled && !rawText.trim()) textNode.data = "";
  }
  function worksSection(section) {
    const sourceRows = [...section.querySelectorAll("tbody tr")];
    function emptySection() {
      const clone = stripIds(section.cloneNode(true));
      clone.querySelector("tbody").replaceChildren();
      clone.querySelector(".doc-grand-total")?.remove(); clone.querySelector(".doc-tax")?.remove();
      return clone;
    }
    let part = emptySection();
    current.body.append(part);
    if (pageHasOverflow(current)) { part.remove(); nextPage(); part = emptySection(); current.body.append(part); }
    for (const sourceRow of sourceRows) {
      const row = stripIds(sourceRow.cloneNode(true));
      part.querySelector("tbody").append(row);
      if (pageHasOverflow(current) && part.querySelectorAll("tbody tr").length > 1) {
        row.remove(); nextPage(); part = emptySection(); current.body.append(part); part.querySelector("tbody").append(row);
      }
    }
    const total = stripIds(section.querySelector(".doc-grand-total").cloneNode(true));
    const tax = stripIds(section.querySelector(".doc-tax").cloneNode(true));
    part.append(total, tax);
    if (pageHasOverflow(current) && part.querySelectorAll("tbody tr").length > 1) {
      total.remove(); tax.remove();
      const lastRow = part.querySelector("tbody tr:last-child"); lastRow?.remove();
      nextPage(); part = emptySection(); current.body.append(part);
      if (lastRow) part.querySelector("tbody").append(lastRow);
      part.append(total, tax);
    }
  }
  function tableSection(section, tbodySelector) {
    const sourceRows = [...section.querySelectorAll(`${tbodySelector} tr`)];
    let part = stripIds(section.cloneNode(true));
    part.querySelector(tbodySelector).replaceChildren();
    current.body.append(part);
    if (pageHasOverflow(current) && current.body.childElementCount > 1) { part.remove(); nextPage(); part = stripIds(section.cloneNode(true)); part.querySelector(tbodySelector).replaceChildren(); current.body.append(part); }
    for (const sourceRow of sourceRows) {
      const row = stripIds(sourceRow.cloneNode(true)); part.querySelector(tbodySelector).append(row);
      if (pageHasOverflow(current) && part.querySelectorAll(`${tbodySelector} tr`).length > 1) {
        row.remove(); nextPage(); part = stripIds(section.cloneNode(true)); part.querySelector(tbodySelector).replaceChildren(); current.body.append(part); part.querySelector(tbodySelector).append(row);
      }
    }
  }
  const children = [...source.children];
  const validity = children.find(node => node.classList.contains("doc-validity"));
  const footer = children.find(node => node.classList.contains("doc-footer"));
  for (const node of children) {
    if (node === validity) {
      const closing = document.createElement("div"); closing.className = "doc-closing";
      closing.append(stripIds(validity.cloneNode(true)));
      if (footer) closing.append(stripIds(footer.cloneNode(true)));
      addBlock(closing);
      continue;
    }
    if (node === footer) continue;
    if (node.matches(".doc-section.doc-works")) worksSection(node);
    else if (node.matches("#doc-stages-section")) tableSection(node, "tbody");
    else addBlock(stripIds(node.cloneNode(true)));
  }
  const count = pages.length;
  pages.forEach((page, index) => {
    page.counter.textContent = `стр. ${index + 1} из ${count}`;
  });
  scaleDocumentPages();
}
function render(data) {
  const source = document.createElement("div");
  documentTemplate.forEach(node => source.append(node.cloneNode(true)));
  putText(source, "doc-meta", `№ ${data.number} · ${dateRu(data.date)}`);
  putText(source, "doc-company", data.company);
  putText(source, "doc-contact", data.contact);
  source.querySelector("#doc-contact-row").hidden = !data.contact;
  putText(source, "doc-project", data.project);
  putParagraphs(source, "doc-task", data.task);
  putParagraphs(source, "doc-solution", data.solution);
  putText(source, "doc-duration", data.duration);
  putParagraphs(source, "doc-payment", data.payment);
  source.querySelector("#doc-extra-block").hidden = !data.conditions;
  if (data.conditions) putParagraphs(source, "doc-conditions", data.conditions);
  putText(source, "doc-valid-until", dateRu(data.validUntil));
  const tbody = source.querySelector("#doc-work-rows");
  data.rows.forEach((work, index) => {
    const tr = document.createElement("tr");
    const name = document.createElement("td"); name.textContent = work.name;
    const description = document.createElement("td");
    if (work.description) description.append(document.createTextNode(`${work.description}\n`));
    const details = document.createElement("small"); details.className = "doc-work-details"; details.textContent = `${work.quantity} ${work.unit} × ${rubles(work.priceCents)}`; description.append(details);
    const amount = document.createElement("td"); amount.textContent = rubles(work.subtotal);
    tr.append(name, description, amount);
    tbody.append(tr);
  });
  const stageBody = source.querySelector("#doc-stage-rows");
  data.stages.forEach(stage => {
    const tr = document.createElement("tr");
    for (const value of [stage.name, stage.result, stage.duration]) { const td = document.createElement("td"); td.textContent = value; tr.append(td); }
    stageBody.append(tr);
  });
  putText(source, "doc-total", rubles(data.total));
  paginateDocument(source);
  document.querySelector("#preview-placeholder").hidden = true;
  document.querySelector("#print-button").hidden = false;
  document.querySelector("#edit-button").hidden = false;
}

createRow({ name: "Разработка лендинга до 7 блоков: структура, дизайн, вёрстка и адаптация", unit: "проект", quantity: "1", price: "32000" });
createRow({ name: "Форма заявки с передачей сообщения на email заказчика", unit: "форма", quantity: "1", price: "6000" });
createRow({ name: "Анимированная графика в одном блоке лендинга", unit: "блок", quantity: "1", price: "4000" });
updateTotal();
createStageRow({ name: "Структура и прототип", result: "Согласованная структура лендинга", duration: "В рамках общего срока" });
createStageRow({ name: "Дизайн и вёрстка", result: "Адаптивный лендинг до 7 блоков", duration: "В рамках общего срока" });
createStageRow({ name: "Форма и передача", result: "Форма заявки и готовые файлы проекта", duration: "В рамках общего срока" });

document.querySelector("#add-work").addEventListener("click", () => {
  createRow();
  rowsRoot.lastElementChild.querySelector("input").focus();
});
document.querySelector("#add-stage").addEventListener("click", () => { createStageRow(); stageRowsRoot.lastElementChild.querySelector("textarea").focus(); });
form.addEventListener("input", event => { if (event.target.matches("input, textarea")) setError(event.target.closest(".field")?.dataset.field, ""); });
form.addEventListener("submit", event => {
  event.preventDefault(); clearErrors();
  const values = {
    number: validText("number", "Номер КП"),
    company: validText("company", "Компания"),
    contact: validText("contact", "Контактное лицо", false),
    project: validText("project", "Название проекта"),
    task: validText("task", "Задача клиента"),
    solution: validText("solution", "Предлагаемое решение"),
    duration: validText("duration", "Срок выполнения"),
    payment: validText("payment", "Порядок оплаты"),
    conditions: validText("conditions", "Дополнительные условия", false)
  };
  const dateValue = document.querySelector("#date").value;
  const validUntilValue = document.querySelector("#validUntil").value;
  const date = localDate(dateValue), validUntil = localDate(validUntilValue);
  if (!date) { setError("date", "Укажите корректную дату КП."); values.date = null; } else values.date = dateValue;
  if (!validUntil) { setError("validUntil", "Укажите корректную дату окончания предложения."); values.validUntil = null; }
  else if (date && validUntil < date) { setError("validUntil", "Дата окончания не может быть раньше даты КП."); values.validUntil = null; }
  else values.validUntil = validUntilValue;
  const rows = getWorkRows();
  const stages = getStages();
  const workError = document.querySelector("#works-error");
  if (!rows.length) workError.textContent = "Добавьте хотя бы одну позицию работ.";
  const total = rows.every(row => row.subtotal !== null) ? rows.reduce((sum, row) => sum + row.subtotal, 0) : null;
  const invalid = Object.values(values).some(value => value === null) || !rows.length || rows.some(row => row.errors.length) || !stages.length || stages.some(stage => stage.error);
  if (invalid) {
    const first = document.querySelector(".field.invalid input, .field.invalid textarea") || (workError.textContent ? rowsRoot.querySelector("input") : null) || (stages.some(stage => stage.error) ? stageRowsRoot.querySelector("[data-stage-key]") : null);
    first?.focus();
    return;
  }
  render({ ...values, rows, stages, total });
  document.querySelector("#document").scrollIntoView({ behavior: "smooth", block: "start" });
});
document.querySelector("#edit-button").addEventListener("click", () => { document.querySelector("#company").focus(); document.querySelector("#form-title").scrollIntoView({ behavior: "smooth", block: "center" }); });
document.querySelector("#print-button").addEventListener("click", () => window.print());
