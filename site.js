const menu = document.querySelector(".menu-toggle");
const navigation = document.querySelector("#navigation");
function toggleMenu(open) {
  menu.setAttribute("aria-expanded", String(open));
  menu.setAttribute("aria-label", open ? "Close navigation" : "Open navigation");
  navigation.classList.toggle("mobile-closed", !open);
}
menu.hidden = false;
toggleMenu(false);
menu.addEventListener("click", () => toggleMenu(menu.getAttribute("aria-expanded") !== "true"));
navigation.addEventListener("click", () => toggleMenu(false));
document.addEventListener("keydown", event => {
  if (event.key === "Escape" && menu.getAttribute("aria-expanded") === "true") {
    toggleMenu(false);
    menu.focus();
  }
});

const recordings = Array.from(document.querySelectorAll(".track audio"));
const audioStatus = document.querySelector(".audio-status");
for (const audio of recordings) {
  const track = audio.closest(".track");
  const controls = track.querySelector(".track-controls");
  const button = controls.querySelector("button");
  const bars = Array.from(controls.querySelectorAll(".waveform i"));
  audio.hidden = true;
  controls.hidden = false;

  function reflectPlayback() {
    const playing = !audio.paused && !audio.ended;
    button.classList.toggle("playing", playing);
    button.setAttribute("aria-label", (playing ? "Pause " : "Play ") + button.dataset.title);
  }
  audio.addEventListener("play", () => {
    recordings.forEach(other => { if (other !== audio) other.pause(); });
    audioStatus.textContent = "";
    reflectPlayback();
  });
  audio.addEventListener("pause", reflectPlayback);
  audio.addEventListener("ended", reflectPlayback);
  audio.addEventListener("timeupdate", () => {
    const progress = audio.duration ? audio.currentTime / audio.duration : 0;
    bars.forEach((bar, index) => bar.classList.toggle("heard", index < progress * bars.length));
  });
  button.addEventListener("click", async () => {
    if (!audio.paused) {
      audio.pause();
      return;
    }
    try {
      await audio.play();
    } catch (error) {
      if (error.name !== "AbortError") audioStatus.textContent = "The recording couldn’t play. Please try again.";
    }
  });
}

const form = document.querySelector("#contact-form");
const { email, message, optIn, intent } = form.elements;
const submit = form.querySelector(".submit");
const hint = form.querySelector("#delivery-hint");
const status = form.querySelector(".form-status");
const draftLink = form.querySelector(".email-fallback");
const config = window.PRUNITY_WEBSITE || {};
const databaseUrl = (config.supabaseUrl || "").trim().replace(/\/+$/, "");
const publicKey = (config.publishableKey || "").trim();
const direct = databaseUrl.startsWith("https://") && publicKey.startsWith("sb_publishable_");
const mailbox = "farnaz@prunityaudio.com";
const consent = "Please subscribe me to the Prunity newsletter and app updates.";
let attempt = null;
let sending = false;

function refreshForm() {
  const newsletter = intent.value === "newsletter";
  document.querySelector("#message-fields").hidden = newsletter;
  document.querySelector("#newsletter-intro").hidden = !newsletter;
  message.required = !newsletter;
  message.disabled = newsletter;
  optIn.disabled = newsletter;
  submit.textContent = direct ? (newsletter ? "Subscribe" : "Send message") : "Continue in email";
  hint.hidden = direct;
}
function clearFeedback() {
  status.textContent = "";
  draftLink.hidden = true;
}
form.hidden = false;
refreshForm();
form.addEventListener("input", event => {
  clearFeedback();
  attempt = null;
  if (event.target.name === "intent") refreshForm();
  if (event.target === message) message.setCustomValidity("");
});

function prepareDraft(data) {
  const subject = data.p_message === null ? "Prunity newsletter signup" : "Message for Prunity Audio";
  const parts = ["Reply email: " + data.p_email];
  if (data.p_message !== null) parts.push(data.p_message);
  if (data.p_newsletter) parts.push(consent);
  const uri = "mailto:" + mailbox + "?subject=" + encodeURIComponent(subject)
    + "&body=" + encodeURIComponent(parts.join("\r\n\r\n"));
  draftLink.href = uri;
  draftLink.hidden = false;
  return uri;
}

form.addEventListener("submit", async event => {
  event.preventDefault();
  if (sending) return;
  clearFeedback();
  const newsletterOnly = intent.value === "newsletter";
  const body = newsletterOnly ? null : message.value.trim();
  if (!newsletterOnly && !body) {
    message.setCustomValidity("Please write a message.");
    message.reportValidity();
    return;
  }
  const data = { p_email: email.value.trim(), p_message: body, p_newsletter: newsletterOnly || optIn.checked };
  if (!direct) {
    const uri = prepareDraft(data);
    status.textContent = "Send the draft in your email app to finish. If it didn’t open, use the link below.";
    window.location.href = uri;
    return;
  }

  // Reuse the ID if a response was lost and the visitor retries the same submission.
  const content = JSON.stringify(data);
  if (attempt?.content !== content) attempt = { content, id: crypto.randomUUID() };
  const inputs = Array.from(form.querySelectorAll("input, textarea, button"));
  const enabled = inputs.filter(input => !input.disabled);
  enabled.forEach(input => { input.disabled = true; });
  sending = true;
  form.setAttribute("aria-busy", "true");
  submit.textContent = newsletterOnly ? "Subscribing…" : "Sending…";
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);
  try {
    const response = await fetch(databaseUrl + "/rest/v1/rpc/submit_website_inquiry", {
      method: "POST",
      headers: { "Content-Type": "application/json", apikey: publicKey },
      body: JSON.stringify({ ...data, p_request_id: attempt.id }),
      signal: controller.signal
    });
    if (!response.ok) throw new Error("Submission was not acknowledged.");
    form.reset();
    attempt = null;
    status.textContent = newsletterOnly ? "You’re subscribed to Prunity updates."
      : data.p_newsletter ? "Thanks! Your message is in, and you’re subscribed to updates."
      : "Thanks! Your message is in.";
  } catch {
    status.textContent = "We couldn’t confirm your submission. Try again or send it by email.";
    prepareDraft(data);
  } finally {
    clearTimeout(timeout);
    enabled.forEach(input => { input.disabled = false; });
    sending = false;
    form.removeAttribute("aria-busy");
    refreshForm();
  }
});
