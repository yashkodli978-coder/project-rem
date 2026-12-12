const form = document.getElementById("chat-form");
const input = document.getElementById("message-input");
const chatBox = document.getElementById("chat-box");
const characterSlot = document.getElementById("character-slot");
const moodText = document.getElementById("rem-mood");
const subtext = document.getElementById("rem-subtext");
const settingsBtn = document.getElementById("settings-btn");
const settingsPanel = document.getElementById("settings-panel");
const compactToggle = document.getElementById("compact-toggle");
const clearChatBtn = document.getElementById("clear-chat-btn");

function setRemState(state) {
  characterSlot.classList.remove("state-idle", "state-thinking", "state-speaking");

  if (state === "thinking") {
    characterSlot.classList.add("state-thinking");
    moodText.textContent = "Thinking...";
    subtext.textContent = "Tumhari baat samajh rahi hoon...";
  } else if (state === "speaking") {
    characterSlot.classList.add("state-speaking");
    moodText.textContent = "Speaking";
    subtext.textContent = "Jawaab de rahi hoon...";
  } else {
    characterSlot.classList.add("state-idle");
    moodText.textContent = "Idle";
    subtext.textContent = "Shant aur taiyaar • Tumhare message ka intezar";
  }
}

function appendMessage(senderLabel, text, role) {
  const wrapper = document.createElement("div");
  wrapper.className = `msg ${role}`;

  const label = document.createElement("span");
  label.className = "sender";
  label.textContent = senderLabel;

  const body = document.createElement("p");
  body.textContent = text;

  wrapper.appendChild(label);
  wrapper.appendChild(body);
  chatBox.appendChild(wrapper);
  chatBox.scrollTop = chatBox.scrollHeight;
}

settingsBtn.addEventListener("click", () => {
  settingsPanel.classList.toggle("hidden");
});

compactToggle.addEventListener("change", () => {
  chatBox.classList.toggle("compact", compactToggle.checked);
});

clearChatBtn.addEventListener("click", () => {
  chatBox.innerHTML = "";
  appendMessage("Rem", "Chat clear kar di gayi hai. Nayi baat shuru karein!", "rem");
  setRemState("idle");
});

form.addEventListener("submit", (event) => {
  event.preventDefault();
  const text = input.value.trim();
  if (!text) return;

  appendMessage("Tum", text, "user");
  input.value = "";
  setRemState("thinking");

  setTimeout(() => {
    setRemState("speaking");
    appendMessage(
      "Rem",
      `Animation test reply: "${text}" dekh liya. (Asli AI brain Phase 4 mein aayega)`,
      "rem"
    );

    setTimeout(() => {
      setRemState("idle");
    }, 1100);
  }, 750);
});
