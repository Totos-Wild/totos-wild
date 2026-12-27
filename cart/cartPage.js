import { cartState } from './cartLogic.js';
import { parseNumber, formatNumber, truncate } from '../base/utils/parse.js';
import { sendOrder } from '../order/orderApi.js';
import { loadProducts } from '../products/productRepository.js';
import { showToast } from '../base/utils/toast.js';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function isValidEmail(email) {
  return EMAIL_PATTERN.test(email);
}

function isValidName(name) {
  return name.trim() !== "";
}

function isValidDate(date) {
  return date !== "" && !Number.isNaN(Date.parse(date));
}

const FIELD_VALIDATORS = {
  "customer-name": isValidName,
  "pickup-date": isValidDate,
  "customer-email": isValidEmail,
};

const inputTimers = new Map();
const INPUT_DELAY_MS = 300;

function setFieldState(input, isValid) {
  const errorElement = document.getElementById(input.id + "-error");
  errorElement.hidden = isValid;
  input.classList.toggle("invalid", !isValid);
}

function handleFormInput(event) {
  const input = event.target;
  const validator = FIELD_VALIDATORS[input.id];
  if (!validator) {
    return;
  }
  clearTimeout(inputTimers.get(input.id));
  const timer = setTimeout(() => {
    const isValid = input.value === "" || validator(input.value);
    setFieldState(input, isValid);
  }, INPUT_DELAY_MS);
  inputTimers.set(input.id, timer);
}

function validateOrderForm() {
  for (const timer of inputTimers.values()) {
    clearTimeout(timer);
  }
  inputTimers.clear();

  let isValid = true;
  for (const [inputId, validator] of Object.entries(FIELD_VALIDATORS)) {
    const input = document.getElementById(inputId);
    const fieldValid = validator(input.value);
    setFieldState(input, fieldValid);
    isValid = isValid && fieldValid;
  }
  return isValid;
}

function updateSubmitButtonState() {
  const submitBtn = document.getElementById("submit-order-btn");
  submitBtn.disabled = cartState.isSelectionEmpty();
}

function setFormDisabled(form, disabled) {
  const formElements = form.querySelectorAll("input, button");
  formElements.forEach((element) => {
    element.disabled = disabled;
  });
}

function renderCartItems(productMap) {
  const container = document.getElementById("cart-items");
  const totalDiv = document.getElementById("cart-total");

  container.innerHTML = "";
  let total = 0;

  for (const [offer, amountSelected] of cartState.selectedOffers.entries()) {
    const product = productMap.get(offer.productId);
    const price = parseNumber(offer.price) * amountSelected;
    total += price;

    container.appendChild(
      createCartRow(
        `${product.name} (${offer.variant})`,
        `${amountSelected} × ${formatNumber(offer.price)}€`,
        `${formatNumber(price)}€`,
        () => {
          cartState.selectedOffers.delete(offer);
          renderCartItems(productMap);
          cartState.saveToStorage();
        }
      )
    );
  }

  for (const [product, positions] of cartState.selectedPositions.entries()) {
    for (const pos of positions) {
      total += parseNumber(pos.price);

      container.appendChild(
        createCartRow(
          `${product.name}`,
          `${formatNumber(pos.weight)} kg`,
          `${formatNumber(pos.price)}€`,
          () => {
            positions.delete(pos);
            if (positions.size === 0) cartState.selectedPositions.delete(product);
            renderCartItems(productMap);
            cartState.saveToStorage();
          }
        )
      );
    }
  }

  let requestSeparatorAdded = false;

  for (const [product, requestText] of cartState.selectedRequests.entries()) {
    if (!requestSeparatorAdded) {
      container.appendChild(createRequestSeparator());
      requestSeparatorAdded = true;
    }

    container.appendChild(
      createRequestEntry(
        product.name,
        `Anfrage: ${truncate(requestText)}`,
        () => {
          cartState.selectedRequests.delete(product);
          renderCartItems(productMap);
          cartState.saveToStorage();
        }
      )
    );
  }

  updateSubmitButtonState();
  totalDiv.textContent = container.children.length === 0
    ? "Keine Produkte ausgewählt."
    : `Gesamtpreis: ${formatNumber(total)}€`;
}

function createCartRow(name, info, price, onRemove) {
  const row = document.createElement("div");
  row.className = "cart-row";

  row.innerHTML = `
    <div class="cart-name">${name}</div>
    <div class="cart-info">${info}</div>
    <div class="cart-price">${price}</div>
    <button class="cart-remove">✕</button>
  `;

  row.querySelector(".cart-remove")
    .addEventListener("click", onRemove);

  return row;
}

function createRequestEntry(name, requestText, onRemove) {
  const entry = document.createElement("div");
  entry.className = "request-entry";

  entry.innerHTML = `
    <div class="request-entry-text">
      <div class="request-entry-name">${name}</div>
      <div class="request-entry-info">${requestText}</div>
    </div>
    <button class="cart-remove">✕</button>
  `;

  entry.querySelector(".cart-remove")
    .addEventListener("click", onRemove);

  return entry;
}

function createRequestSeparator() {
  const sep = document.createElement("div");
  sep.className = "cart-separator";
  sep.textContent = "Anfragen";
  return sep;
}

async function sendOrderClick(productMap) {
  const form = document.getElementById("cart-form");
  const loader = document.getElementById("loader");

  try {
    const name = document.getElementById("customer-name").value;
    const email = document.getElementById("customer-email").value;
    const date = document.getElementById("pickup-date").value;
    const note = document.getElementById("order-note").value;
    const selectedOffers = cartState.createOfferData(productMap);
    const selectedPositions = cartState.createPositionData();
    const requests = cartState.createRequestData();

    if (!validateOrderForm()) {
      showToast('Bitte alle Pflichtfelder korrekt ausfüllen.', 'error');
      return;
    }

    setFormDisabled(form, true);
    loader.classList.remove("hidden");

    await sendOrder(name, email, date, note, selectedOffers, selectedPositions, requests);

    loader.classList.add("hidden");
    setFormDisabled(form, false);

    showToast('Bestellung erfolgreich gesendet!', 'success', true);
    cartState.clear();
    document.getElementById("customer-name").value = "";
    document.getElementById("customer-email").value = "";
    document.getElementById("pickup-date").value = "";
    document.getElementById("order-note").value = "";
    renderCartItems(productMap);

    window.location.href = "../index.html";
  } catch (error) {
    showToast('Fehler beim Senden der Bestellung: ' + error.message, 'error');
  } finally {
    setFormDisabled(form, false);
    loader.classList.add("hidden");
  }
}

export async function initializeCartPage() {
  const loader = document.getElementById("loader");
  loader.classList.remove("hidden");
  
  try {
    const productMap = await loadProducts();
    updateSubmitButtonState();
    renderCartItems(productMap);

    document.getElementById("cart-form").addEventListener("input", handleFormInput);

    document.getElementById("cart-form").addEventListener("submit", (e) => {
      e.preventDefault();
      sendOrderClick(productMap);
    });
  } catch (ex) {
    document.getElementById("cart-items").innerHTML = "<p>Fehler beim Laden der Produkte</p>";
    console.error(ex);
  } finally {
    loader.classList.add("hidden");
  }
}

initializeCartPage();
