"use strict";

const requiredIngredients = ["chickpeas", "spinach", "lemon"];
const ingredientAliases = new Map([
  ["chickpea", "chickpeas"],
  ["garbanzo beans", "chickpeas"],
  ["garbanzo bean", "chickpeas"],
  ["baby spinach", "spinach"],
  ["lemons", "lemon"]
]);
const storageKeys = {
  ingredients: "pantry-picks.ingredients",
  saved: "pantry-picks.salad-saved"
};

function readStorage(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? fallback;
  } catch {
    return fallback;
  }
}

function writeStorage(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

const storedIngredients = readStorage(storageKeys.ingredients, []);
const ingredients = new Set(
  Array.isArray(storedIngredients)
    ? storedIngredients.filter(item => typeof item === "string" && item.length > 0 && item.length <= 60)
    : []
);
let saved = readStorage(storageKeys.saved, false) === true;

const views = {
  search: { label: "Ingredient Search", section: document.querySelector("#search") },
  results: { label: "Recipe Results", section: document.querySelector("#results") },
  recipe: { label: "Recipe Details", section: document.querySelector("#recipe") },
  saved: { label: "Saved Recipes", section: document.querySelector("#saved") }
};
const navigation = document.querySelectorAll(".site-navigation a");
const form = document.querySelector("#ingredient-form");
const input = document.querySelector("#ingredient-input");
const addButton = document.querySelector("#add-ingredient");
const suggestions = document.querySelectorAll(".suggestion-list button");
const ingredientStatus = document.querySelector("#ingredient-status");
const ingredientList = document.querySelector("#selected-ingredients");
const findButton = document.querySelector("#find-recipes");
const resultIngredients = document.querySelector("#result-ingredients");
const matchingRecipes = document.querySelector("#matching-recipes");
const emptyResults = document.querySelector("#no-matches");
const saveButton = document.querySelector("#save-recipe");
const saveStatus = document.querySelector("#save-status");
const savedEmpty = document.querySelector("#saved-empty");
const savedRecipes = document.querySelector("#saved-recipes");
const recipeBackLink = document.querySelector("#recipe-back-link");

function displayName(ingredient) {
  return ingredient[0].toLocaleUpperCase() + ingredient.slice(1);
}

function renderIngredients(message) {
  for (const chip of suggestions) {
    chip.setAttribute("aria-pressed", String(ingredients.has(chip.dataset.ingredient)));
  }

  const items = Array.from(ingredients, ingredient => {
    const item = document.createElement("li");
    const removeButton = document.createElement("button");
    removeButton.type = "button";
    removeButton.className = "ingredient-chip selected-ingredient";
    removeButton.textContent = displayName(ingredient) + " ×";
    removeButton.setAttribute("aria-label", "Remove " + ingredient);
    removeButton.addEventListener("click", () => {
      ingredients.delete(ingredient);
      updateIngredients(displayName(ingredient) + " removed.");
      input.focus();
    });
    item.append(removeButton);
    return item;
  });
  ingredientList.replaceChildren(...items);

  findButton.disabled = ingredients.size === 0;
  ingredientStatus.textContent = message ?? (
    ingredients.size ? ingredients.size + " selected." : "Selected ingredients appear here."
  );
}

function updateIngredients(message) {
  writeStorage(storageKeys.ingredients, [...ingredients]);
  renderIngredients(message);
}

function addIngredient() {
  const typedIngredient = input.value.trim().toLowerCase().replace(/\s+/g, " ");
  if (!typedIngredient) {
    input.setCustomValidity("Enter an ingredient or choose one below.");
    input.reportValidity();
    input.focus();
    return;
  }

  const ingredient = ingredientAliases.get(typedIngredient) ?? typedIngredient;
  const alreadySelected = ingredients.has(ingredient);
  ingredients.add(ingredient);
  input.value = "";
  input.focus();
  updateIngredients(
    displayName(ingredient) + (alreadySelected ? " is already selected." : " added.")
  );
}

function renderResults() {
  const missing = requiredIngredients.filter(ingredient => !ingredients.has(ingredient));
  matchingRecipes.hidden = missing.length > 0;
  emptyResults.hidden = missing.length === 0;

  resultIngredients.textContent = ingredients.size
    ? "Your ingredients: " + Array.from(ingredients, displayName).join(", ")
    : "";
  if (missing.length) {
    emptyResults.textContent = ingredients.size
      ? "No complete match yet. Add " + new Intl.ListFormat("en").format(missing) + " to make the salad."
      : "Add ingredients to find a recipe.";
  }
}

function renderSaved() {
  saveButton.setAttribute("aria-pressed", String(saved));
  saveButton.textContent = saved ? "✓ Saved" : "Save recipe";
  savedEmpty.hidden = saved;
  savedRecipes.hidden = !saved;
}

function showView(moveFocus) {
  const fragment = location.hash.slice(1);
  const fromSaved = fragment === "saved-recipe";
  const viewName = fromSaved ? "recipe" : (Object.hasOwn(views, fragment) ? fragment : "search");
  const view = views[viewName];

  if (viewName === "results") renderResults();
  if (viewName === "recipe") {
    recipeBackLink.href = fromSaved ? "#saved" : "#results";
    recipeBackLink.textContent = fromSaved ? "Back to saved recipes" : "Back to recipe results";
    saveStatus.textContent = "";
  }
  if (viewName === "recipe" || viewName === "saved") renderSaved();

  for (const page of Object.values(views)) {
    page.section.hidden = page !== view;
  }
  for (const link of navigation) {
    const active = fromSaved || viewName === "saved" ? "#saved" : "#search";
    if (link.hash === active) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  }

  document.title = view.label + " | Pantry Picks";
  if (moveFocus) {
    view.section.querySelector("h1").focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }
}

for (const chip of suggestions) {
  chip.addEventListener("click", () => {
    const ingredient = chip.dataset.ingredient;
    const removed = ingredients.delete(ingredient);
    if (!removed) ingredients.add(ingredient);
    updateIngredients(displayName(ingredient) + (removed ? " removed." : " added."));
  });
}

input.addEventListener("input", () => input.setCustomValidity(""));
input.addEventListener("keydown", event => {
  if (event.key === "Enter" && input.value.trim() && !event.isComposing) {
    event.preventDefault();
    addIngredient();
  }
});
addButton.addEventListener("click", addIngredient);
form.addEventListener("submit", event => {
  event.preventDefault();
  if (input.value.trim()) addIngredient();
  if (ingredients.size) location.hash = "results";
});

saveButton.addEventListener("click", () => {
  saved = !saved;
  const stored = writeStorage(storageKeys.saved, saved);
  renderSaved();
  saveStatus.textContent = saved
    ? (stored ? "Recipe added to Saved." : "Recipe saved for this visit.")
    : "Recipe removed from Saved.";
});

document.querySelector(".skip-link").addEventListener("click", event => {
  event.preventDefault();
  document.querySelector("#main-content").focus();
});
window.addEventListener("hashchange", () => showView(true));
window.addEventListener("storage", event => {
  if (event.key === storageKeys.saved || event.key === null) {
    saved = readStorage(storageKeys.saved, false) === true;
    renderSaved();
  }
});

renderIngredients();
showView(Boolean(location.hash));
