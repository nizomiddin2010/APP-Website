(() => {
  const page = document.body?.dataset?.page || "";

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  const storage = {
    load(key, fallback) {
      try {
        const raw = localStorage.getItem(key);
        if (raw == null) return fallback;
        return JSON.parse(raw);
      } catch {
        return fallback;
      }
    },
    save(key, value) {
      try {
        localStorage.setItem(key, JSON.stringify(value));
      } catch {
        // ignore
      }
    },
  };

  const uid = () => {
    if (globalThis.crypto?.randomUUID) return crypto.randomUUID();
    return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
  };

  function initCalculator() {
    const input = $("#calcInput");
    const display = $("#calcDisplay");
    const evalBtn = $("#calcEval");
    const clearBtn = $("#calcClear");
    const keys = $$(".key");

    if (!input || !display) return;

    let expr = "";

    const sync = () => {
      input.value = expr;
      display.textContent = expr.trim() ? expr : "0";
    };

    const allowed = /^[0-9+\-*/().\s]+$/;
    const sanitize = (value) => value.replace(/\s+/g, " ").trim();

    const evaluate = () => {
      const candidate = sanitize(expr);
      if (!candidate) return;
      if (!allowed.test(candidate)) {
        display.textContent = "Error";
        return;
      }
      try {
        // eslint-disable-next-line no-new-func
        const result = Function(`"use strict"; return (${candidate});`)();
        if (typeof result !== "number" || !Number.isFinite(result)) {
          display.textContent = "Error";
          return;
        }
        expr = String(result);
        sync();
      } catch {
        display.textContent = "Error";
      }
    };

    evalBtn?.addEventListener("click", () => {
      expr = input.value;
      sync();
      evaluate();
    });
    clearBtn?.addEventListener("click", () => {
      expr = "";
      sync();
    });

    input.addEventListener("input", () => {
      expr = input.value;
      sync();
    });
    input.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        expr = input.value;
        sync();
        evaluate();
      }
    });

    keys.forEach((btn) => {
      btn.addEventListener("click", () => {
        const key = btn.dataset.key;
        const action = btn.dataset.action;

        if (action === "clear") {
          expr = "";
          sync();
          return;
        }
        if (action === "backspace") {
          expr = expr.slice(0, -1);
          sync();
          return;
        }
        if (action === "equals") {
          evaluate();
          return;
        }
        if (key) {
          expr += key;
          sync();
        }
      });
    });

    sync();
  }

  function initTodo() {
    const form = $("#todoForm");
    const input = $("#todoInput");
    const list = $("#todoList");
    const empty = $("#todoEmpty");
    const clearAllBtn = $("#todoClearAll");

    if (!form || !input || !list || !empty) return;

    const KEY = "miniapps.todo.v1";
    let items = storage.load(KEY, []);

    const render = () => {
      list.innerHTML = "";
      if (!Array.isArray(items) || items.length === 0) {
        empty.hidden = false;
        return;
      }
      empty.hidden = true;

      items.forEach((it) => {
        const li = document.createElement("li");
        li.className = "item";
        li.dataset.id = it.id;

        const left = document.createElement("div");
        left.className = "item-left";

        const checkbox = document.createElement("input");
        checkbox.className = "check";
        checkbox.type = "checkbox";
        checkbox.checked = !!it.done;
        checkbox.setAttribute("aria-label", "Toggle done");

        const title = document.createElement("span");
        title.className = "item-title" + (it.done ? " done" : "");
        title.textContent = it.text;
        title.title = it.text;

        left.appendChild(checkbox);
        left.appendChild(title);

        const actions = document.createElement("div");
        actions.className = "item-actions";

        const del = document.createElement("button");
        del.className = "btn";
        del.type = "button";
        del.textContent = "Delete";

        actions.appendChild(del);

        li.appendChild(left);
        li.appendChild(actions);
        list.appendChild(li);

        checkbox.addEventListener("change", () => {
          it.done = checkbox.checked;
          storage.save(KEY, items);
          render();
        });
        del.addEventListener("click", () => {
          items = items.filter((x) => x.id !== it.id);
          storage.save(KEY, items);
          render();
        });
      });
    };

    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const text = input.value.trim();
      if (!text) return;
      items.unshift({ id: uid(), text, done: false, createdAt: Date.now() });
      storage.save(KEY, items);
      input.value = "";
      render();
    });

    clearAllBtn?.addEventListener("click", () => {
      if (!items.length) return;
      const ok = confirm("Clear all tasks?");
      if (!ok) return;
      items = [];
      storage.save(KEY, items);
      render();
    });

    render();
  }

  function initContacts() {
    const form = $("#contactForm");
    const nameInput = $("#contactName");
    const phoneInput = $("#contactPhone");
    const emailInput = $("#contactEmail");
    const noteInput = $("#contactNote");
    const cancelEditBtn = $("#contactCancelEdit");
    const clearAllBtn = $("#contactClearAll");
    const searchInput = $("#contactSearch");
    const count = $("#contactCount");
    const list = $("#contactList");
    const empty = $("#contactEmpty");

    if (
      !form ||
      !nameInput ||
      !phoneInput ||
      !emailInput ||
      !noteInput ||
      !list ||
      !empty
    )
      return;

    const KEY = "miniapps.contacts.v1";
    let contacts = storage.load(KEY, []);
    let editingId = null;

    const resetForm = () => {
      editingId = null;
      form.reset();
      cancelEditBtn.hidden = true;
      nameInput.focus();
    };

    const filtered = () => {
      const q = (searchInput?.value || "").trim().toLowerCase();
      if (!q) return contacts;
      return contacts.filter((c) => {
        return (
          String(c.name || "").toLowerCase().includes(q) ||
          String(c.phone || "").toLowerCase().includes(q) ||
          String(c.email || "").toLowerCase().includes(q) ||
          String(c.note || "").toLowerCase().includes(q)
        );
      });
    };

    const render = () => {
      const shown = Array.isArray(contacts) ? filtered() : [];
      list.innerHTML = "";
      if (count) count.textContent = `${shown.length} contact(s)`;

      if (!shown.length) {
        empty.hidden = false;
        return;
      }
      empty.hidden = true;

      shown.forEach((c) => {
        const li = document.createElement("li");
        li.className = "item";

        const left = document.createElement("div");
        left.className = "item-left";

        const title = document.createElement("div");
        title.style.minWidth = "0";

        const line1 = document.createElement("div");
        line1.className = "item-title";
        line1.textContent = c.name || "(No name)";

        const line2 = document.createElement("div");
        line2.className = "muted small";
        const parts = [];
        if (c.phone) parts.push(c.phone);
        if (c.email) parts.push(c.email);
        if (c.note) parts.push(c.note);
        line2.textContent = parts.join(" • ");

        title.appendChild(line1);
        title.appendChild(line2);

        left.appendChild(title);

        const actions = document.createElement("div");
        actions.className = "item-actions";

        const edit = document.createElement("button");
        edit.className = "btn";
        edit.type = "button";
        edit.textContent = "Edit";

        const del = document.createElement("button");
        del.className = "btn";
        del.type = "button";
        del.textContent = "Delete";

        actions.appendChild(edit);
        actions.appendChild(del);

        li.appendChild(left);
        li.appendChild(actions);
        list.appendChild(li);

        edit.addEventListener("click", () => {
          editingId = c.id;
          nameInput.value = c.name || "";
          phoneInput.value = c.phone || "";
          emailInput.value = c.email || "";
          noteInput.value = c.note || "";
          cancelEditBtn.hidden = false;
          nameInput.focus();
        });

        del.addEventListener("click", () => {
          const ok = confirm(`Delete "${c.name || "contact"}"?`);
          if (!ok) return;
          contacts = contacts.filter((x) => x.id !== c.id);
          storage.save(KEY, contacts);
          if (editingId === c.id) resetForm();
          render();
        });
      });
    };

    cancelEditBtn?.addEventListener("click", () => resetForm());
    clearAllBtn?.addEventListener("click", () => {
      if (!contacts.length) return;
      const ok = confirm("Clear all contacts?");
      if (!ok) return;
      contacts = [];
      storage.save(KEY, contacts);
      resetForm();
      render();
    });
    searchInput?.addEventListener("input", () => render());

    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const name = nameInput.value.trim();
      const phone = phoneInput.value.trim();
      const email = emailInput.value.trim();
      const note = noteInput.value.trim();

      if (!name) {
        nameInput.focus();
        return;
      }

      if (editingId) {
        contacts = contacts.map((c) =>
          c.id === editingId ? { ...c, name, phone, email, note } : c
        );
      } else {
        contacts.unshift({
          id: uid(),
          name,
          phone,
          email,
          note,
          createdAt: Date.now(),
        });
      }

      storage.save(KEY, contacts);
      resetForm();
      render();
    });

    if (!Array.isArray(contacts)) contacts = [];
    render();
  }

  document.addEventListener("DOMContentLoaded", () => {
    if (page === "calculator") initCalculator();
    if (page === "game") initRps();
    if (page === "todo") initTodo();
    if (page === "contacts") initContacts();
  });

  function initRps() {
    const playerPick = $("#rpsPlayerPick");
    const botPick = $("#rpsBotPick");
    const message = $("#rpsMessage");
    const playerScoreEl = $("#rpsPlayerScore");
    const botScoreEl = $("#rpsBotScore");
    const roundEl = $("#rpsRound");
    const resetBtn = $("#rpsReset");
    const choiceButtons = $$(".rps-cell.choice");

    if (
      !playerPick ||
      !botPick ||
      !message ||
      !playerScoreEl ||
      !botScoreEl ||
      !roundEl
    )
      return;

    const KEY = "miniapps.rps.v1";
    const state = storage.load(KEY, { player: 0, bot: 0, round: 0 });

    const emoji = {
      rock: "✊",
      paper: "✋",
      scissors: "✌️",
    };

    const choices = /** @type {const} */ (["rock", "paper", "scissors"]);
    const randomChoice = () => choices[Math.floor(Math.random() * choices.length)];

    const winner = (player, bot) => {
      if (player === bot) return "draw";
      if (
        (player === "rock" && bot === "scissors") ||
        (player === "paper" && bot === "rock") ||
        (player === "scissors" && bot === "paper")
      )
        return "player";
      return "bot";
    };

    const setMessage = (text, tone) => {
      message.textContent = text;
      message.classList.remove("good", "bad", "neutral");
      if (tone) message.classList.add(tone);
    };

    const renderScore = () => {
      playerScoreEl.textContent = String(state.player || 0);
      botScoreEl.textContent = String(state.bot || 0);
      roundEl.textContent = String(state.round || 0);
    };

    const clearSelected = () => choiceButtons.forEach((b) => b.classList.remove("selected"));

    const save = () => storage.save(KEY, state);

    const playRound = (player) => {
      const bot = randomChoice();
      const result = winner(player, bot);

      state.round = (state.round || 0) + 1;
      playerPick.textContent = emoji[player];
      botPick.textContent = emoji[bot];

      if (result === "player") {
        state.player = (state.player || 0) + 1;
        setMessage("Siz yutdingiz WINNER", "good");
      } else if (result === "bot") {
        state.bot = (state.bot || 0) + 1;
        setMessage("Bot yutdi LOSER", "bad");
      } else {
        setMessage("Durrang 🤝", "neutral");
      }

      renderScore();
      save();
    };

    choiceButtons.forEach((btn) => {
      btn.addEventListener("click", () => {
        const choice = btn.dataset.choice;
        if (!choice || !(choice in emoji)) return;
        clearSelected();
        btn.classList.add("selected");
        playRound(choice);
      });
    });

    resetBtn?.addEventListener("click", () => {
      const ok = confirm("Restart game? (score 0 bo‘ladi)");
      if (!ok) return;
      state.player = 0;
      state.bot = 0;
      state.round = 0;
      playerPick.textContent = "—";
      botPick.textContent = "—";
      clearSelected();
      setMessage("Choose one 👇", "");
      renderScore();
      save();
    });

    renderScore();
  }
})();
