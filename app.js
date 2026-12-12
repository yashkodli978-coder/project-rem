const form = document.getElementById("chat-form");
const input = document.getElementById("message-input");
const sendBtn = document.getElementById("send-btn");
const chatBox = document.getElementById("chat-box");
const characterSlot = document.getElementById("character-slot");
const moodText = document.getElementById("rem-mood");
const subtext = document.getElementById("rem-subtext");
const statusEl = document.getElementById("connection-status");

const settingsBtn = document.getElementById("settings-btn");
const settingsPanel = document.getElementById("settings-panel");
const compactToggle = document.getElementById("compact-toggle");
const apiKeyInput = document.getElementById("api-key-input");
const saveKeyBtn = document.getElementById("save-key-btn");
const clearChatBtn = document.getElementById("clear-chat-btn");

const STORAGE_KEY = "project_rem_gemini_key";
const SYSTEM_INSTRUCTION =
  "Tumhara naam Rem hai. Tum ek friendly, helpful aur natural AI companion ho. Hinglish ya user ki bhasha mein short, clear aur warm replies do.";

let chatHistory = [];

function getApiKey() {
  return (localStorage.getItem(STORAGE_KEY) || "").trim();
}

function updateStatus() {
  if (getApiKey()) {
    statusEl.textContent = "AI Connected • Ready";
  } else {
    statusEl.textContent = "API Key Needed • Settings";
  }
}

function setRemState(state) {
  characterSlot.classList.remove("state-idle", "state-thinking", "state-speaking");

  if (state === "thinking") {
    characterSlot.classList.add("state-thinking");
    moodText.textContent = "Thinking...";
    subtext.textContent = "AI se jawaab laa rahi hoon...";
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

async function fetchRemReply(userMessage) {
  const apiKey = getApiKey();
  if (!apiKey) {
    throw new Error("Pehle Settings mein jaakar Gemini API Key save karo.");
  }

  chatHistory.push({
    role: "user",
    parts: [{ text: userMessage }]
  });

  const recentHistory = chatHistory.slice(-12);

  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${encodeURIComponent(apiKey)}`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        systemInstruction: {
          parts: [{ text: SYSTEM_INSTRUCTION }]
        },
        contents: recentHistory
      })
    }
  );

  const data = await response.json();

  if (!response.ok) {
    chatHistory.pop();
    const errMsg = data?.error?.message || `API Error (${response.status})`;
    throw new Error(errMsg);
  }

  const replyText =
    data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim() ||
    "Koi jawaab nahi mil paya, thodi der baad try karo.";

  chatHistory.push({
    role: "model",
    parts: [{ text: replyText }]
  });

  return replyText;
}

// Settings & Key handling
apiKeyInput.value = getApiKey();
updateStatus();

settingsBtn.addEventListener("click", () => {
  settingsPanel.classList.toggle("hidden");
});

compactToggle.addEventListener("change", () => {
  chatBox.classList.toggle("compact", compactToggle.checked);
});

saveKeyBtn.addEventListener("click", () => {
  const cleaned = apiKeyInput.value.trim();
  if (cleaned) {
    localStorage.setItem(STORAGE_KEY, cleaned);
    appendMessage("Rem", "API key save ho gayi! Ab seedha baat kar sakte hain.", "rem");
  } else {
    localStorage.removeItem(STORAGE_KEY);
    appendMessage("Rem", "API key hata di gayi hai.", "rem");
  }
  updateStatus();
});

clearChatBtn.addEventListener("click", () => {
  chatHistory = [];
  chatBox.innerHTML = "";
  appendMessage("Rem", "Chat aur memory clear kar di gayi hai. Nayi baat shuru karein!", "rem");
  setRemState("idle");
});

// Chat submit
form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const text = input.value.trim();
  if (!text) return;

  appendMessage("Tum", text, "user");
  input.value = "";
  input.disabled = true;
  sendBtn.disabled = true;
  setRemState("thinking");

  try {
    const reply = await fetchRemReply(text);
    setRemState("speaking");
    appendMessage("Rem", reply, "rem");

    const speakDuration = Math.min(2200, Math.max(900, reply.length * 25));
    setTimeout(() => {
      setRemState("idle");
    }, speakDuration);
  } catch (err) {
    appendMessage("Rem", `Error: ${err.message}`, "rem");
    setRemState("idle");
  } finally {
    input.disabled = false;
    sendBtn.disabled = false;
    input.focus();
  }
});
