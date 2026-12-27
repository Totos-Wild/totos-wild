const getBasePath = () => {
  const currentPath = window.location.pathname;
  const isInSubfolder = currentPath.includes('/impressum/') || 
                       currentPath.includes('/datenschutz/') || 
                       currentPath.includes('/warenkorb/');
  return isInSubfolder ? '../' : '';
};

const CART_STORAGE_KEY = 'cartState';

function getCartCount() {
  try {
    const stored = sessionStorage.getItem(CART_STORAGE_KEY);
    if (!stored) {
      return 0;
    }
    const state = JSON.parse(stored);
    const offerCount = (state.selectedOffers || []).reduce((sum, entry) => sum + entry[1], 0);
    const positionCount = (state.selectedPositions || []).reduce((sum, entry) => sum + entry[1].length, 0);
    const requestCount = (state.selectedRequests || []).length;
    return offerCount + positionCount + requestCount;
  } catch (error) {
    return 0;
  }
}

function updateCartBadge() {
  const cartBtn = document.getElementById("cart-btn");
  if (!cartBtn) {
    return;
  }
  const count = getCartCount();
  const label = count > 0 ? `Warenkorb (${count})` : "Warenkorb";
  cartBtn.querySelector(".footer-text").textContent = label;
}

window.addEventListener("cart-changed", updateCartBadge);

const footerHTML = (showLegend = false) => {
  const basePath = getBasePath();
  
  return `
  <footer>
    ${showLegend ? `
    <div class="product-legend">
      <div>Auf Lager<span class="legend-color in-stock"></span></div>
      <div>Wenig auf Lager<span class="legend-color low-stock"></span></div>
      <div>Vorbestellung<span class="legend-color no-stock"></span></div>
    </div>
    ` : ''}
    
    <div class="footer-links">
      <a href="${basePath}impressum/" class="button-default footer-btn footer-link-btn">Impressum</a>
      <a href="${basePath}datenschutz/" class="button-default footer-btn footer-link-btn">Datenschutz</a>
    </div>
    
    <a href="${basePath}" class="button-default footer-btn" id="home-btn">
      <img src="${basePath}images/haus.png" class="footer-icon">
      <span class="footer-text">Startseite</span>
    </a>
    
    <a href="${basePath}warenkorb/" class="button-default footer-btn" id="cart-btn">
      <img src="${basePath}images/cart-icon.png" class="footer-icon">
      <span class="footer-text">Warenkorb</span>
    </a>
  </footer>
  `;
};

function insertFooter(showLegend = false) {
  document.body.insertAdjacentHTML('beforeend', footerHTML(showLegend));
  updateCartBadge();
}
