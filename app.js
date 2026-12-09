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

function initializeGallery() {
  const nameBoxes = document.querySelectorAll(".name-box");
  const imageCards = document.querySelectorAll(".image-card");
  let draggedBox = null;
  let isPointerDragging = false;
  let offsetX = 0;
  let offsetY = 0;

  // Handle pointer-based dragging (more reliable than HTML5 drag-drop)
  nameBoxes.forEach((box) => {
    box.addEventListener("pointerdown", (e) => {
      if (e.pointerType === "mouse" && e.button !== 0) return;
      draggedBox = box;
      isPointerDragging = true;
      box.classList.add("dragging");
      
      // Calculate offset from cursor to box center
      const rect = box.getBoundingClientRect();
      offsetX = e.clientX - rect.left;
      offsetY = e.clientY - rect.top;
      
      e.preventDefault();
    });
  });

  document.addEventListener("pointermove", (e) => {
    if (!isPointerDragging || !draggedBox) return;

    // Position the dragged box at the cursor
    draggedBox.style.left = (e.clientX - offsetX) + "px";
    draggedBox.style.top = (e.clientY - offsetY) + "px";

    // Check if hovering over any image card
    imageCards.forEach((card) => {
      const rect = card.getBoundingClientRect();
      const isHovering =
        e.clientX >= rect.left &&
        e.clientX <= rect.right &&
        e.clientY >= rect.top &&
        e.clientY <= rect.bottom;

      if (isHovering) {
        card.classList.add("drag-over");
      } else {
        card.classList.remove("drag-over");
        card.classList.remove("correct");
        card.classList.remove("incorrect");
      }
    });
  });

  document.addEventListener("pointerup", (e) => {
    if (!isPointerDragging || !draggedBox) {
      imageCards.forEach((card) => {
        card.classList.remove("drag-over");
      });
      isPointerDragging = false;
      draggedBox = null;
      return;
    }

    // Check which card is under the cursor at release
    imageCards.forEach((card) => {
      const rect = card.getBoundingClientRect();
      const isHovering =
        e.clientX >= rect.left &&
        e.clientX <= rect.right &&
        e.clientY >= rect.top &&
        e.clientY <= rect.bottom;

      if (isHovering) {
        const draggedName = draggedBox.textContent;
        const secretValue = card.dataset.secret;
        const label = card.querySelector(".card-label");
        
        if (label) {
          label.textContent = draggedName;
          card.classList.add("has-label");
          
          // Remove all previous state classes
          card.classList.remove("drag-over", "correct", "incorrect");
          
          // Check if the name matches the secret value
          if (draggedName === secretValue) {
            card.classList.add("correct");
          } else {
            card.classList.add("incorrect");
          }
        }
      } else {
        card.classList.remove("drag-over");
      }
    });

    // Reset the dragged box to original position
    draggedBox.style.left = "";
    draggedBox.style.top = "";
    draggedBox.classList.remove("dragging");
    isPointerDragging = false;
    draggedBox = null;
  });

  // Also keep HTML5 drag-drop as fallback
  nameBoxes.forEach((box) => {
    box.addEventListener("dragstart", (e) => {
      e.dataTransfer.effectAllowed = "copy";
      e.dataTransfer.setData("text/plain", box.textContent);
    });
  });

  imageCards.forEach((card) => {
    card.addEventListener("dragover", (e) => {
      e.preventDefault();
      e.dataTransfer.dropEffect = "copy";
      card.classList.add("drag-over");
    });

    card.addEventListener("dragenter", (e) => {
      e.preventDefault();
      card.classList.add("drag-over");
    });

    card.addEventListener("dragleave", (e) => {
      if (e.target === card) {
        card.classList.remove("drag-over");
      }
    });

    card.addEventListener("drop", (e) => {
      e.preventDefault();
      card.classList.remove("drag-over");
      
      const draggedName = e.dataTransfer.getData("text/plain");
      const secretValue = card.dataset.secret;
      
      if (draggedName) {
        const label = card.querySelector(".card-label");
        if (label) {
          label.textContent = draggedName;
          card.classList.add("has-label");
          
          // Check if the name matches the secret value
          if (draggedName === secretValue) {
            card.classList.add("correct");
          } else {
            card.classList.add("incorrect");
          }
        }
      }
    });
  });
}

function initializeWebsite() {
  initializeGallery();
}

if (typeof document !== "undefined") {
  initializeWebsite();
}
