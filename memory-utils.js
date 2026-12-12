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
