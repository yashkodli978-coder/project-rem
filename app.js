const form = document.getElementById("chat-form");
const input = document.getElementById("message-input");
const chatBox = document.getElementById("chat-box");
const moodText = document.getElementById("rem-mood");
const settingsBtn = document.getElementById("settings-btn");
const settingsPanel = document.getElementById("settings-panel");
const compactToggle = document.getElementById("compact-toggle");
const clearChatBtn = document.getElementById("clear-chat-btn");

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
  moodText.textContent = "Idle";
});

form.addEventListener("submit", (event) => {
  event.preventDefault();
  const text = input.value.trim();
  if (!text) return;

  appendMessage("Tum", text, "user");
  input.value = "";
  moodText.textContent = "Thinking...";

  setTimeout(() => {
    appendMessage(
      "Rem",
      `UI test reply: "${text}" mil gaya. (AI response Phase 4 mein aayega)`,
      "rem"
    );
    moodText.textContent = "Idle";
  }, 350);
});
