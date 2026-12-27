const keypad = document.getElementById("keypad");
const resultEl = document.getElementById("result");
const expressionEl = document.getElementById("expression");
const modeName = document.getElementById("modeName");
const calculator = document.getElementById("calculator");

document.getElementById("minimizeWindow")?.addEventListener("click", () => window.windowControls?.minimize());
document.getElementById("maximizeWindow")?.addEventListener("click", () => window.windowControls?.maximize());
document.getElementById("closeWindow")?.addEventListener("click", () => window.windowControls?.close());

let current = "0";
let expression = "";
let waitingForOperand = false;
let history = [];
let mode = "standard";

const standardKeys = [
  ["%", "%"], ["CE", "CE"], ["C", "C"], ["back", "⌫"],
  ["1/x", "1/x"], ["square", "x²"], ["sqrt", "²√x"], ["divide", "÷"],
  ["7", "7"], ["8", "8"], ["9", "9"], ["multiply", "×"],
  ["4", "4"], ["5", "5"], ["6", "6"], ["minus", "−"],
  ["1", "1"], ["2", "2"], ["3", "3"], ["plus", "+"],
  ["sign", "±"], ["0", "0"], ["decimal", ","], ["equals", "="]
];

const scientificKeys = [
  ["second", "2nd"], ["pi", "π"], ["e", "e"], ["CE", "CE"], ["back", "⌫"],
  ["square", "x²"], ["1/x", "1/x"], ["abs", "|x|"], ["exp", "exp"], ["percent", "%"],
  ["sqrt", "√"], ["(", "("], [")", ")"], ["factorial", "n!"], ["divide", "÷"],
  ["pow", "xʸ"], ["7", "7"], ["8", "8"], ["9", "9"], ["multiply", "×"],
  ["10x", "10ˣ"], ["4", "4"], ["5", "5"], ["6", "6"], ["minus", "−"],
  ["log", "log"], ["1", "1"], ["2", "2"], ["3", "3"], ["plus", "+"],
  ["ln", "ln"], ["sign", "±"], ["0", "0"], ["decimal", ","], ["equals", "="]
];

function formatNumber(value) {
  if (!Number.isFinite(value)) return "Ошибка";
  if (Math.abs(value) >= 1e12 || (Math.abs(value) > 0 && Math.abs(value) < 1e-9)) {
    return value.toExponential(10).replace(/\.?0+e/, "e");
  }
  return parseFloat(value.toPrecision(12)).toLocaleString("ru-RU", {
    maximumFractionDigits: 12,
    useGrouping: false
  }).replace(".", ",");
}

function parseDisplay(value) {
  return Number(String(value).replace(/\s/g, "").replace(",", "."));
}

function render() {
  resultEl.textContent = current;
  expressionEl.textContent = expression;
}

function renderKeys(keys, scientific = false) {
  keypad.className = scientific ? "keypad scientific" : "keypad";
  keypad.innerHTML = "";
  keys.forEach(([action, label]) => {
    const button = document.createElement("button");
    button.className = "key";
    if (/^\d$/.test(label) || label === "0") button.classList.add("number");
    if (["+", "−", "×", "÷", "="].includes(label)) button.classList.add(action === "equals" ? "equals" : "operator");
    if (!/^\d$/.test(label) && label !== "0" && !["+", "−", "×", "÷", "="].includes(label)) button.classList.add("function");
    button.dataset.action = action;
    button.textContent = label;
    keypad.appendChild(button);
  });
}

renderKeys(standardKeys);

function addHistory(exp, res) {
  history.unshift({ expression: exp, result: res });
  renderHistory();
}

function renderHistory() {
  const list = document.getElementById("historyList");
  if (!history.length) {
    list.innerHTML = '<div class="history-empty">Здесь будет история вычислений</div>';
    return;
  }
  list.innerHTML = history.map((item, index) =>
    `<div class="history-entry" data-index="${index}">
      <div class="h-expression">${item.expression}</div>
      <div class="h-result">${item.result}</div>
    </div>`
  ).join("");
}

function safeEvaluate(input) {
  let s = input
    .replace(/×/g, "*").replace(/÷/g, "/").replace(/−/g, "-")
    .replace(/,/g, ".").replace(/π/g, "pi").replace(/\be\b/g, "e");
  s = s.replace(/pi/g, String(Math.PI)).replace(/(\d|\))\s*\(/g, "$1*(");
  s = s.replace(/\^/g, "**");
  if (!/^[0-9+\-*/().\s*]+$/.test(s)) throw new Error("Недопустимое выражение");
  const result = Function(`"use strict"; return (${s})`)();
  if (!Number.isFinite(result)) throw new Error("Ошибка");
  return result;
}

function handleAction(action) {
  if (/^\d$/.test(action)) {
    if (waitingForOperand) { current = action; waitingForOperand = false; }
    else current = current === "0" ? action : current + action;
  } else if (action === "decimal") {
    if (waitingForOperand) { current = "0,"; waitingForOperand = false; }
    else if (!current.includes(",")) current += ",";
  } else if (action === "C") {
    current = "0"; expression = ""; waitingForOperand = false;
  } else if (action === "CE") {
    current = "0";
  } else if (action === "back") {
    current = current.length > 1 ? current.slice(0, -1) : "0";
  } else if (action === "sign") {
    if (current !== "0") current = current.startsWith("-") ? current.slice(1) : "-" + current;
  } else if (action === "pi") {
    current = formatNumber(Math.PI); waitingForOperand = false;
  } else if (action === "e") {
    current = formatNumber(Math.E); waitingForOperand = false;
  } else if (["plus", "minus", "multiply", "divide", "pow"].includes(action)) {
    const symbols = { plus: "+", minus: "−", multiply: "×", divide: "÷", pow: "^" };
    expression = `${expression || current} ${symbols[action]} `;
    waitingForOperand = true;
  } else if (action === "equals") {
    if (!expression) return;
    try {
      const full = expression + (waitingForOperand ? "" : current);
      if (!full.trim()) return;
      const value = safeEvaluate(full);
      const result = formatNumber(value);
      addHistory(full, result);
      expression = `${full} =`;
      current = result;
      waitingForOperand = true;
    } catch {
      current = "Ошибка";
    }
  } else if (action === "percent") {
    current = formatNumber(parseDisplay(current) / 100);
  } else if (action === "square") {
    const value = parseDisplay(current);
    const result = formatNumber(value * value);
    expression = `sqr(${current})`;
    current = result; waitingForOperand = true;
  } else if (action === "sqrt") {
    const value = parseDisplay(current);
    if (value < 0) current = "Ошибка";
    else { expression = `√(${current})`; current = formatNumber(Math.sqrt(value)); }
  } else if (action === "1/x") {
    const value = parseDisplay(current);
    if (value === 0) current = "Ошибка";
    else { expression = `1/(${current})`; current = formatNumber(1 / value); }
  } else if (action === "abs") {
    current = formatNumber(Math.abs(parseDisplay(current)));
  } else if (action === "factorial") {
    const value = parseDisplay(current);
    if (!Number.isInteger(value) || value < 0 || value > 170) current = "Ошибка";
    else {
      let result = 1;
      for (let i = 2; i <= value; i++) result *= i;
      expression = `${value}!`; current = formatNumber(result);
    }
  } else if (action === "log") {
    const value = parseDisplay(current);
    current = value > 0 ? formatNumber(Math.log10(value)) : "Ошибка";
  } else if (action === "ln") {
    const value = parseDisplay(current);
    current = value > 0 ? formatNumber(Math.log(value)) : "Ошибка";
  } else if (action === "10x") {
    current = formatNumber(Math.pow(10, parseDisplay(current)));
  } else if (action === "exp") {
    expression = `${current}e`; waitingForOperand = true;
  } else if (action === "(" || action === ")") {
    if (waitingForOperand) { expression += action; }
  }
  render();
}

keypad.addEventListener("click", event => {
  const button = event.target.closest(".key");
  if (button) handleAction(button.dataset.action);
});

document.addEventListener("keydown", event => {
  if (mode !== "standard" && mode !== "scientific") return;
  if (/^\d$/.test(event.key)) handleAction(event.key);
  else if (event.key === ",") handleAction("decimal");
  else if (event.key === ".") handleAction("decimal");
  else if (event.key === "+" ) handleAction("plus");
  else if (event.key === "-") handleAction("minus");
  else if (event.key === "*") handleAction("multiply");
  else if (event.key === "/") handleAction("divide");
  else if (event.key === "Enter" || event.key === "=") handleAction("equals");
  else if (event.key === "Backspace") handleAction("back");
  else if (event.key === "Escape") handleAction("C");
});

document.getElementById("historyButton").addEventListener("click", () => {
  document.getElementById("historyPanel").classList.toggle("open");
});
document.getElementById("closeHistory").addEventListener("click", () => {
  document.getElementById("historyPanel").classList.remove("open");
});
document.getElementById("clearHistory").addEventListener("click", () => {
  history = []; renderHistory();
});
document.getElementById("historyList").addEventListener("click", event => {
  const entry = event.target.closest(".history-entry");
  if (!entry) return;
  current = history[Number(entry.dataset.index)].result;
  expression = "";
  render();
  document.getElementById("historyPanel").classList.remove("open");
});

const sidebar = document.getElementById("sidebar");
document.getElementById("menuButton").addEventListener("click", () => sidebar.classList.toggle("open"));

function switchMode(nextMode) {
  mode = nextMode;
  document.querySelectorAll(".nav-item").forEach(item => item.classList.toggle("active", item.dataset.mode === mode));
  sidebar.classList.remove("open");
  const labels = { standard: "Обычный", scientific: "Инженерный", bmi: "ИМТ", converter: "Конвертер" };
  modeName.textContent = labels[mode];

  document.querySelector(".special-panel")?.remove();
  document.querySelector(".display").style.display = "";
  keypad.style.display = "";

  if (mode === "standard") {
    renderKeys(standardKeys);
    calculator.queryGridTemplateRows = "";
  } else if (mode === "scientific") {
    renderKeys(scientificKeys, true);
  } else {
    document.querySelector(".display").style.display = "none";
    keypad.style.display = "none";
    if (mode === "bmi") renderBmi();
    if (mode === "converter") renderConverter();
  }
}

document.querySelectorAll(".nav-item").forEach(item => {
  item.addEventListener("click", () => switchMode(item.dataset.mode));
});

function removeSpecialPanel() {
  document.querySelector(".special-panel")?.remove();
}

function renderBmi() {
  removeSpecialPanel();
  const panel = document.createElement("section");
  panel.className = "special-panel";
  panel.innerHTML = `
    <div class="panel-title">Индекс массы тела</div>
    <div class="bmi-form">
      <div class="field-row">
        <div class="field"><label for="height">Рост</label><input id="height" type="number" min="50" max="250" value="175" /></div>
        <div class="field"><label for="weight">Вес</label><input id="weight" type="number" min="20" max="300" value="70" /></div>
      </div>
      <button class="calculate-bmi" id="calculateBmi">Вычислить ИМТ</button>
      <div class="bmi-result hidden" id="bmiResult">
        <div class="bmi-value" id="bmiValue"></div>
        <div class="bmi-status" id="bmiStatus"></div>
        <div class="scale"><span></span><span></span><span></span><span></span></div>
      </div>
    </div>`;
  calculator.appendChild(panel);
  document.getElementById("calculateBmi").addEventListener("click", () => {
    const h = Number(document.getElementById("height").value) / 100;
    const w = Number(document.getElementById("weight").value);
    if (!h || !w || h < .5 || h > 2.5) return;
    const bmi = w / (h * h);
    let status = "Избыточная масса";
    if (bmi < 18.5) status = "Недостаточная масса";
    else if (bmi < 25) status = "Нормальная масса";
    else if (bmi >= 30) status = "Ожирение";
    document.getElementById("bmiValue").textContent = bmi.toFixed(1);
    document.getElementById("bmiStatus").textContent = status;
    document.getElementById("bmiResult").classList.remove("hidden");
  });
}

function renderConverter() {
  removeSpecialPanel();
  const panel = document.createElement("section");
  panel.className = "special-panel";
  panel.innerHTML = `
    <div class="panel-title">Конвертер длины</div>
    <div class="converter-form">
      <div class="converter-row">
        <div class="field"><label for="fromValue">Исходная величина</label><input id="fromValue" type="number" value="1" /></div>
        <button class="swap-button" id="swapUnits">⇄</button>
        <div class="field"><label for="toValue">Результат</label><input id="toValue" type="text" readonly /></div>
      </div>
      <div class="field-row" style="margin-top:16px">
        <div class="field"><label for="fromUnit">Из</label><select id="fromUnit"><option value="m">Метры</option><option value="km">Километры</option><option value="cm">Сантиметры</option><option value="ft">Футы</option><option value="mi">Мили</option></select></div>
        <div class="field"><label for="toUnit">В</label><select id="toUnit"><option value="km">Километры</option><option value="m" selected>Метры</option><option value="cm">Сантиметры</option><option value="ft">Футы</option><option value="mi">Мили</option></select></div>
      </div>
    </div>`;
  calculator.appendChild(panel);
  const factors = { m: 1, km: 1000, cm: .01, ft: .3048, mi: 1609.344 };
  const convert = () => {
    const value = Number(document.getElementById("fromValue").value);
    const from = document.getElementById("fromUnit").value;
    const to = document.getElementById("toUnit").value;
    const result = value * factors[from] / factors[to];
    document.getElementById("toValue").value = Number.isFinite(result) ? formatNumber(result) : "";
  };
  ["fromValue", "fromUnit", "toUnit"].forEach(id =>
    document.getElementById(id).addEventListener("input", convert)
  );
  document.getElementById("swapUnits").addEventListener("click", () => {
    const from = document.getElementById("fromUnit");
    const to = document.getElementById("toUnit");
    [from.value, to.value] = [to.value, from.value];
    convert();
  });
  convert();
}
