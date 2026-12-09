export function remainingCharacters(value, limit = 180) {
  return Math.max(0, limit - value.length);
}

export function createMemoryMarkup(text) {
  const article = document.createElement("article");
  article.className = "idea-card new-card";

  const tag = document.createElement("span");
  tag.className = "tag tag-purple";
  tag.textContent = "NEW IDEA";

  const heading = document.createElement("h3");
  heading.textContent = text;

  const footer = document.createElement("footer");
  const timestamp = document.createElement("span");
  timestamp.textContent = "Just now";
  const arrow = document.createElement("span");
  arrow.textContent = "↗";
  footer.append(timestamp, arrow);

  article.append(tag, heading, footer);
  return article;
}

function initializeWebsite() {
  const form = document.querySelector("#memory-form");
  const input = document.querySelector("#memory-input");
  const characterCount = document.querySelector("#character-count");
  const message = document.querySelector("#form-message");
  const grid = document.querySelector("#idea-grid");
  const addButton = document.querySelector("#add-idea");

  document.querySelector("#year").textContent = new Date().getFullYear();

  input.addEventListener("input", () => {
    const remaining = remainingCharacters(input.value);
    characterCount.textContent = `${input.value.length} / 180`;
    characterCount.style.color = remaining < 20 ? "#9b4b4b" : "";
  });

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const text = input.value.trim();
    if (!text) return;

    const card = createMemoryMarkup(text);
    grid.prepend(card);
    form.reset();
    characterCount.textContent = "0 / 180";
    message.textContent = "Memory saved to your preview workspace.";
    card.scrollIntoView({ behavior: "smooth", block: "center" });
  });

  addButton.addEventListener("click", () => {
    document.querySelector("#workspace").scrollIntoView({ behavior: "smooth" });
    input.focus({ preventScroll: true });
  });
}

if (typeof document !== "undefined") {
  initializeWebsite();
}
