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
const voiceToggle = document.getElementById("voice-toggle");
const compactToggle = document.getElementById("compact-toggle");
const apiKeyInput = document.getElementById("api-key-input");
const saveKeyBtn = document.getElementById("save-key-btn");
const clearChatBtn = document.getElementById("clear-chat-btn");

const STORAGE_KEY = "project_rem_gemini_key";
const VOICE_PREF_KEY = "project_rem_voice_enabled";
const SYSTEM_INSTRUCTION =
  "Tumhara naam Rem hai. Tum ek friendly, helpful aur natural AI companion ho. Hinglish ya user ki bhasha mein short, clear aur warm replies do. Aawaaz mein padhne layak natural text likho; emojis ya symbols kam rakho.";

let chatHistory = [];
let fallbackSpeakTimer = null;

function getApiKey() {
  return (localStorage.getItem(STORAGE_KEY) || "").trim();
}

function isVoiceEnabled() {
  const saved = localStorage.getItem(VOICE_PREF_KEY);
  return saved === null ? true : saved === "true";
}

function setVoiceEnabled(enabled) {
  localStorage.setItem(VOICE_PREF_KEY, String(enabled));
  if (!enabled && "speechSynthesis" in window) {
    window.speechSynthesis.cancel();
  }
}

function updateStatus() {
  if (getApiKey()) {
    statusEl.textContent = "AI Connected • Ready";
  } else {
    statusEl.textContent = "API Key Needed • Settings";
  }
}

function setRemState(state, reactionNote = "") {
  characterSlot.classList.remove("state-idle", "state-thinking", "state-speaking");

  if (state === "thinking") {
    characterSlot.classList.add("state-thinking");
    moodText.textContent = "Thinking...";
    subtext.textContent = reactionNote || "AI se jawaab laa rahi hoon...";
  } else if (state === "speaking") {
    characterSlot.classList.add("state-speaking");
    moodText.textContent = "Speaking";
    subtext.textContent = reactionNote || "Aawaaz mein jawaab de rahi hoon...";
  } else {
    characterSlot.classList.add("state-idle");
    moodText.textContent = "Idle";
    subtext.textContent = reactionNote || "Shant aur taiyaar • Tumhare message ka intezar";
  }
}

function cleanTextForSpeech(text) {
  return text
    .replace(/[*#_`~]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function pickBestVoice() {
  if (!("speechSynthesis" in window)) return null;
  const voices = window.speechSynthesis.getVoices() || [];
  if (!voices.length) return null;

  return (
    voices.find((v) => /hi-IN|en-IN/i.test(v.lang) && /female|google|natural/i.test(v.name)) ||
    voices.find((v) => /hi-IN|en-IN/i.test(v.lang)) ||
    voices.find((v) => /female/i.test(v.name)) ||
    voices[0]
  );
}

function warmUpSpeechEngine() {
  if (!("speechSynthesis" in window)) return;
  try {
    window.speechSynthesis.getVoices();
  } catch (_) {}
}

function speakRemReply(rawText) {
  clearTimeout(fallbackSpeakTimer);

  const cleanText = cleanTextForSpeech(rawText);
  if (!isVoiceEnabled() || !cleanText || !("speechSynthesis" in window)) {
    fallbackSpeakTimer = setTimeout(() => {
      setRemState("idle");
    }, Math.min(2000, Math.max(800, cleanText.length * 20)));
    return;
  }

  try {
    warmUpSpeechEngine();

    if (window.speechSynthesis.speaking || window.speechSynthesis.pending) {
      window.speechSynthesis.cancel();
    }

    const utterance = new SpeechSynthesisUtterance(cleanText);
    const selectedVoice = pickBestVoice();

    if (selectedVoice) {
      utterance.voice = selectedVoice;
      utterance.lang = selectedVoice.lang;
    } else {
      utterance.lang = "hi-IN";
    }

    utterance.rate = 1.05;
    utterance.pitch = 1.15;
    utterance.volume = 1.0;

    let started = false;
    let finished = false;

    const finishSpeaking = () => {
      if (finished) return;
      finished = true;
      clearTimeout(fallbackSpeakTimer);
      setRemState("idle");
    };

    // Jab tak audio start na ho, status mein "taiyaar ho rahi hai" dikhe
    setRemState("speaking", "Aawaaz taiyaar ho rahi hai...");

    utterance.onstart = () => {
      if (finished) return;
      started = true;
      clearTimeout(fallbackSpeakTimer);
      setRemState("speaking", "Bolte hue jawaab de rahi hoon...");
      fallbackSpeakTimer = setTimeout(finishSpeaking, 25000);
    };

    utterance.onend = finishSpeaking;
    utterance.onerror = (e) => {
      console.warn("TTS error:", e);
      finishSpeaking();
    };

    // Agar 15s mein bhi engine start na kare to stuck na rahe, idle ho jaye
    fallbackSpeakTimer = setTimeout(() => {
      if (!started) {
        finishSpeaking();
      }
    }, 15000);

    window.speechSynthesis.speak(utterance);
  } catch (err) {
    console.warn("SpeechSynthesis failed:", err);
    setRemState("idle");
  }
}

if ("speechSynthesis" in window && typeof window.speechSynthesis.onvoiceschanged !== "undefined") {
  window.speechSynthesis.onvoiceschanged = () => {
    pickBestVoice();
  };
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
  const apiKey = getApiKey().trim();
  if (!apiKey) {
    throw new Error(
      "API key set nahi hai. Upar Settings mein apni Gemini API key save karo."
    );
  }

  chatHistory.push({
    role: "user",
    parts: [{ text: userMessage }]
  });

  const recentHistory = chatHistory.slice(-12);

  let response;
  try {
    response = await fetch(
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
  } catch (_) {
    chatHistory.pop();
    throw new Error(
      "Network error aaya hai. Apna internet connection check karke dobara try karo."
    );
  }

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    chatHistory.pop();
    const rawErr = data?.error?.message || "";
    if (response.status === 400 || /api key/i.test(rawErr)) {
      throw new Error(
        "API key valid nahi lag rahi. Settings mein jaakar key check karo."
      );
    }
    if (response.status === 429 || /quota|resource_exhausted/i.test(rawErr)) {
      throw new Error(
        "API quota/limit reach ho gayi hai. Thodi der baad dobara try karo."
      );
    }
    throw new Error(
      rawErr || "Server se sahi jawaab nahi mil paya. Thodi der baad try karo."
    );
  }

  const replyText =
    data?.candidates?.[0]?.content?.parts?.[0]?.text ||
    "Koi jawaab nahi mil paya, thodi der baad try karo.";

  chatHistory.push({
    role: "model",
    parts: [{ text: replyText }]
  });

  return replyText;
}


// Settings & Key handling
apiKeyInput.value = getApiKey();
voiceToggle.checked = isVoiceEnabled();
updateStatus();

settingsBtn.addEventListener("click", () => {
  settingsPanel.classList.toggle("hidden");
});

voiceToggle.addEventListener("change", () => {
  setVoiceEnabled(voiceToggle.checked);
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
  clearTimeout(fallbackSpeakTimer);
    chatHistory = [];
    chatBox.innerHTML = "";
    appendMessage("Rem", "Chat aur memory clear kar di gayi hai.", "rem");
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
    setRemState("thinking", "Soch rahi hoon • Reaction taiyaar kar rahi hoon...");
    warmUpSpeechEngine();

    try {
      const reply = await fetchRemReply(text);
      appendMessage("Rem", reply, "rem");
      speakRemReply(reply);

  } catch (err) {
    appendMessage("Rem", `Error: ${err.message}`, "rem");
    setRemState("idle");
  } finally {
    input.disabled = false;
    sendBtn.disabled = false;
    input.focus();
  }
});
