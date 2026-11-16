import * as api from "./api.js";
import { startGame } from "./game.js";

const SAVED_KEY = "bahman.login";
const form = document.getElementById("nameForm");
const nameInput = document.getElementById("playerName");
const phoneInput = document.getElementById("playerPhone");
const errorEl = document.getElementById("formError");
const button = document.getElementById("startButton");

// Pre-fill the form for returning players.
try {
  const saved = JSON.parse(localStorage.getItem(SAVED_KEY));
  if (saved) {
    nameInput.value = saved.name || "";
    phoneInput.value = saved.phone || "";
  }
} catch { /* ignore */ }

function showError(msg, input) {
  errorEl.textContent = msg;
  [nameInput, phoneInput].forEach((el) => el.classList.toggle("invalid", el === input));
  input?.focus();
}

[nameInput, phoneInput].forEach((el) =>
  el.addEventListener("input", () => { el.classList.remove("invalid"); errorEl.textContent = ""; })
);

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  const name = nameInput.value.trim().replace(/\s+/g, " ");
  const phone = phoneInput.value.trim();

  if (name.length < 2) return showError("Введите имя (минимум 2 буквы).", nameInput);
  const digits = phone.replace(/\D/g, "");
  if (digits.length < 10 || digits.length > 15 || /[^\d\s()+-]/.test(phone)) {
    return showError("Введите корректный номер телефона.", phoneInput);
  }

  button.disabled = true;
  button.textContent = "Загрузка…";
  try { localStorage.setItem(SAVED_KEY, JSON.stringify({ name, phone })); } catch { /* ignore */ }

  const player = await api.getOrCreatePlayer(name, phone);
  document.getElementById("overlay").classList.add("hidden");
  setTimeout(() => document.getElementById("overlay").remove(), 400);
  startGame(player, api);
});
