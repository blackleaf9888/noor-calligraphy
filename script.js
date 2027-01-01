// ============================================================================
// Noor Calligraphy — Storefront, Shop, Cart & Order Management
// ============================================================================

import {
  collection,
  getDocs,
  addDoc,
  query,
  orderBy,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

import {
  db,
  PRODUCT_CATEGORIES,
  STORE_WHATSAPP_NUMBER,
  isFirebaseConfigured
} from "./firebase-config.js";

const CART_STORAGE_KEY = "noor_calligraphy_cart";
let allProducts = [];

// ============================================================================
// Shared Helpers
// ============================================================================

function formatPKR(amount) {
  const num = Number(amount) || 0;
  return `PKR ${num.toLocaleString("en-PK")}`;
}

function escapeHtml(str = "") {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function showToast(message) {
  const container = document.getElementById("toastContainer");
  if (!container) return;
  const toast = document.createElement("div");
  toast.className = "toast";
  toast.textContent = message;
  container.appendChild(toast);
  setTimeout(() => {
    toast.remove();
  }, 3200);
}

function renderFirebaseNotice(containerId) {
  if (isFirebaseConfigured()) return;
  const el = document.getElementById(containerId);
  if (!el) return;
  el.innerHTML = `
    <div class="config-banner">
      <strong>Firebase Setup Required:</strong> Update <code>firebase-config.js</code> with your Firebase project credentials
      and follow <code>FIREBASE_SETUP.md</code> to load live products and save customer orders.
    </div>
  `;
}

// ============================================================================
// Cart State (localStorage)
// ============================================================================

function getCart() {
  try {
    const raw = localStorage.getItem(CART_STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function saveCart(cart) {
  localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
  updateCartBadge();
}

function updateCartBadge() {
  const badge = document.getElementById("cartCount");
  if (!badge) return;
  const totalQty = getCart().reduce((sum, item) => sum + item.quantity, 0);
  badge.textContent = String(totalQty);
}

function addToCart(productId) {
  const product = allProducts.find((p) => p.id === productId);
  if (!product) return;
  if (product.soldOut) {
    showToast("This artwork is currently sold out.");
    return;
  }

  const cart = getCart();
  const existing = cart.find((item) => item.id === product.id);
  if (existing) {
    existing.quantity += 1;
  } else {
    cart.push({
      id: product.id,
      name: product.name,
      price: Number(product.price),
      category: product.category,
      imageUrl: product.imageUrl || "",
      quantity: 1
    });
  }
  saveCart(cart);
  showToast(`Added "${product.name}" to your cart.`);
}

// ============================================================================
// Firestore Product Loader
// ============================================================================

async function fetchAllProducts() {
  if (!isFirebaseConfigured()) {
    return [];
  }
  const q = query(collection(db, "products"), orderBy("createdAt", "desc"));
  const snapshot = await getDocs(q);
  return snapshot.docs.map((docSnap) => ({
    id: docSnap.id,
    ...docSnap.data()
  }));
}

// ============================================================================
// Product Card & Detail Modal
// ============================================================================

function createProductCardHTML(product) {
  const soldOut = Boolean(product.soldOut);
  const featured = Boolean(product.featured);
  const imgSrc = escapeHtml(product.imageUrl || "");

  return `
    <article class="product-card">
      <div class="product-image-wrap">
        <img src="${imgSrc}" alt="${escapeHtml(product.name)}" loading="lazy"
             onerror="this.src='data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 width=%22400%22 height=%22300%22%3E%3Crect fill=%22%2316161c%22 width=%22400%22 height=%22300%22/%3E%3Ctext x=%2250%25%22 y=%2250%25%22 fill=%22%23d4af37%22 font-family=%22serif%22 font-size=%2220%22 text-anchor=%22middle%22%3ENoor Calligraphy%3C/text%3E%3C/svg%3E'" />
        <div class="product-badges">
          <span>${featured ? '<span class="badge badge-featured">Featured</span>' : ""}</span>
          <span>${soldOut ? '<span class="badge badge-soldout">Sold Out</span>' : ""}</span>
        </div>
      </div>
      <div class="product-body">
        <div class="product-category">${escapeHtml(product.category || "Calligraphy")}</div>
        <h3 class="product-title">${escapeHtml(product.name)}</h3>
        <div class="product-price">${formatPKR(product.price)}</div>
        <div class="product-actions">
          <button type="button" class="btn btn-dark btn-sm js-view-details" data-id="${escapeHtml(product.id)}">
            View Details
          </button>
          <button type="button" class="btn btn-gold btn-sm js-add-cart" data-id="${escapeHtml(product.id)}" ${soldOut ? "disabled" : ""}>
            ${soldOut ? "Sold Out" : "Add to Cart"}
          </button>
        </div>
      </div>
    </article>
  `;
}

function openProductModal(productId) {
  const product = allProducts.find((p) => p.id === productId);
  const modal = document.getElementById("productModal");
  const content = document.getElementById("productModalContent");
  if (!product || !modal || !content) return;

  const soldOut = Boolean(product.soldOut);
  content.innerHTML = `
    <img class="modal-product-img" src="${escapeHtml(product.imageUrl || "")}" alt="${escapeHtml(product.name)}" />
    <div class="modal-product-info">
      <div class="product-category">${escapeHtml(product.category || "Calligraphy")}</div>
      <h2 style="font-family: var(--font-display); font-size: 1.65rem; color: var(--cream); margin-bottom: 10px;">
        ${escapeHtml(product.name)}
      </h2>
      <div style="font-size: 1.35rem; font-weight: 700; color: var(--gold-light); margin-bottom: 16px;">
        ${formatPKR(product.price)}
      </div>
      <div style="margin-bottom: 16px;">
        ${
          soldOut
            ? '<span class="badge badge-soldout">Currently Sold Out</span>'
            : '<span class="badge badge-featured">Available for Order</span>'
        }
      </div>
      <p style="color: var(--cream-soft); font-size: 0.96rem; margin-bottom: 24px; white-space: pre-line;">
        ${escapeHtml(product.description || "Handcrafted Islamic calligraphy artwork.")}
      </p>
      <div style="margin-top: auto; display: flex; gap: 12px; flex-wrap: wrap;">
        <button type="button" class="btn btn-gold js-modal-add-cart" data-id="${escapeHtml(product.id)}" ${soldOut ? "disabled" : ""} style="flex: 1;">
          ${soldOut ? "Sold Out" : "Add to Cart"}
        </button>
        <a href="cart.html" class="btn btn-outline">Go to Cart</a>
      </div>
    </div>
  `;

  const addBtn = content.querySelector(".js-modal-add-cart");
  if (addBtn) {
    addBtn.addEventListener("click", () => {
      addToCart(product.id);
    });
  }

  modal.classList.add("open");
  modal.setAttribute("aria-hidden", "false");
}

function bindProductGridEvents(container) {
  if (!container) return;
  container.addEventListener("click", (e) => {
    const viewBtn = e.target.closest(".js-view-details");
    if (viewBtn) {
      openProductModal(viewBtn.dataset.id);
      return;
    }
    const cartBtn = e.target.closest(".js-add-cart");
    if (cartBtn) {
      addToCart(cartBtn.dataset.id);
    }
  });
}

function setupModalListeners() {
  const modal = document.getElementById("productModal");
  const closeBtn = document.getElementById("closeProductModal");
  if (!modal) return;

  if (closeBtn) {
    closeBtn.addEventListener("click", () => {
      modal.classList.remove("open");
      modal.setAttribute("aria-hidden", "true");
    });
  }

  modal.addEventListener("click", (e) => {
    if (e.target === modal) {
      modal.classList.remove("open");
      modal.setAttribute("aria-hidden", "true");
    }
  });
}

// ============================================================================
// Home Page Initialization
// ============================================================================

async function initHomePage() {
  renderFirebaseNotice("firebaseNoticeHome");

  // Render Categories
  const catGrid = document.getElementById("homeCategoriesGrid");
  const categoryGlyphs = ["آية", "الله", "ثُلُث", "كُوفي", "اِسم", "ذَهَب"];
  if (catGrid) {
    catGrid.innerHTML = PRODUCT_CATEGORIES.map(
      (cat, idx) => `
      <a href="shop.html?category=${encodeURIComponent(cat)}" class="category-card">
        <div class="category-icon">${categoryGlyphs[idx % categoryGlyphs.length]}</div>
        <h3>${escapeHtml(cat)}</h3>
        <p>Browse Collection &rarr;</p>
      </a>
    `
    ).join("");
  }

  // Contact & WhatsApp links
  const waBtn = document.getElementById("directWhatsAppBtn");
  if (waBtn) {
    waBtn.href = `https://wa.me/${STORE_WHATSAPP_NUMBER}?text=${encodeURIComponent(
      "Assalamu Alaikum! I would like to inquire about Noor Calligraphy artworks."
    )}`;
  }

  const contactForm = document.getElementById("contactForm");
  if (contactForm) {
    contactForm.addEventListener("submit", (e) => {
      e.preventDefault();
      const name = document.getElementById("contactName").value.trim();
      const phone = document.getElementById("contactPhone").value.trim();
      const msg = document.getElementById("contactMessage").value.trim();
      const text = `Assalamu Alaikum Noor Calligraphy!\nName: ${name}\nPhone: ${phone}\nInquiry: ${msg}`;
      window.open(`https://wa.me/${STORE_WHATSAPP_NUMBER}?text=${encodeURIComponent(text)}`, "_blank", "noopener");
    });
  }

  const featuredGrid = document.getElementById("featuredProductsGrid");
  const latestGrid = document.getElementById("latestProductsGrid");

  bindProductGridEvents(featuredGrid);
  bindProductGridEvents(latestGrid);

  try {
    allProducts = await fetchAllProducts();

    const featured = allProducts.filter((p) => p.featured).slice(0, 4);
    const latest = allProducts.slice(0, 8);

    if (featuredGrid) {
      featuredGrid.innerHTML =
        featured.length > 0
          ? featured.map(createProductCardHTML).join("")
          : `<div class="empty-state">No featured artworks yet. Upload products and mark them as Featured in the Admin Dashboard.</div>`;
    }

    if (latestGrid) {
      latestGrid.innerHTML =
        latest.length > 0
          ? latest.map(createProductCardHTML).join("")
          : `<div class="empty-state">No artworks uploaded yet. Add your first calligraphy piece from the Admin Dashboard.</div>`;
    }
  } catch (error) {
    console.error("Error loading home products:", error);
    if (featuredGrid) featuredGrid.innerHTML = `<div class="empty-state">Unable to load products. Check your Firebase configuration and Firestore rules.</div>`;
    if (latestGrid) latestGrid.innerHTML = `<div class="empty-state">Unable to load latest artworks.</div>`;
  }
}

// ============================================================================
// Shop Page Initialization
// ============================================================================

async function initShopPage() {
  renderFirebaseNotice("firebaseNoticeShop");

  const searchInput = document.getElementById("searchInput");
  const categorySelect = document.getElementById("categorySelect");
  const sortSelect = document.getElementById("sortSelect");
  const categoryPills = document.getElementById("categoryPills");
  const shopGrid = document.getElementById("shopProductsGrid");
  const resultsCount = document.getElementById("resultsCount");

  bindProductGridEvents(shopGrid);

  // Populate categories
  const params = new URLSearchParams(window.location.search);
  let activeCategory = params.get("category") || "all";

  if (categorySelect) {
    PRODUCT_CATEGORIES.forEach((cat) => {
      const opt = document.createElement("option");
      opt.value = cat;
      opt.textContent = cat;
      categorySelect.appendChild(opt);
    });
    categorySelect.value = PRODUCT_CATEGORIES.includes(activeCategory) ? activeCategory : "all";
    activeCategory = categorySelect.value;
  }

  function renderCategoryPills() {
    if (!categoryPills) return;
    const cats = ["all", ...PRODUCT_CATEGORIES];
    categoryPills.innerHTML = cats
      .map(
        (cat) => `
        <button type="button" class="pill-btn ${activeCategory === cat ? "active" : ""}" data-category="${escapeHtml(cat)}">
          ${cat === "all" ? "All Artworks" : escapeHtml(cat)}
        </button>
      `
      )
      .join("");
  }

  function applyFilters() {
    const queryText = (searchInput?.value || "").trim().toLowerCase();
    const sortBy = sortSelect?.value || "newest";

    let filtered = allProducts.filter((product) => {
      const matchesCat = activeCategory === "all" || product.category === activeCategory;
      const matchesSearch =
        !queryText ||
        (product.name || "").toLowerCase().includes(queryText) ||
        (product.description || "").toLowerCase().includes(queryText) ||
        (product.category || "").toLowerCase().includes(queryText);
      return matchesCat && matchesSearch;
    });

    if (sortBy === "price-asc") {
      filtered.sort((a, b) => Number(a.price) - Number(b.price));
    } else if (sortBy === "price-desc") {
      filtered.sort((a, b) => Number(b.price) - Number(a.price));
    } else if (sortBy === "featured") {
      filtered.sort((a, b) => Number(Boolean(b.featured)) - Number(Boolean(a.featured)));
    }

    if (resultsCount) {
      resultsCount.textContent = `Showing ${filtered.length} ${filtered.length === 1 ? "artwork" : "artworks"}`;
    }

    if (shopGrid) {
      shopGrid.innerHTML =
        filtered.length > 0
          ? filtered.map(createProductCardHTML).join("")
          : `<div class="empty-state">No calligraphy artworks match your current filter.</div>`;
    }
  }

  renderCategoryPills();

  if (categoryPills) {
    categoryPills.addEventListener("click", (e) => {
      const btn = e.target.closest(".pill-btn");
      if (!btn) return;
      activeCategory = btn.dataset.category;
      if (categorySelect) categorySelect.value = activeCategory;
      renderCategoryPills();
      applyFilters();
    });
  }

  if (categorySelect) {
    categorySelect.addEventListener("change", () => {
      activeCategory = categorySelect.value;
      renderCategoryPills();
      applyFilters();
    });
  }

  if (searchInput) searchInput.addEventListener("input", applyFilters);
  if (sortSelect) sortSelect.addEventListener("change", applyFilters);

  try {
    allProducts = await fetchAllProducts();
    applyFilters();
  } catch (error) {
    console.error("Error loading shop products:", error);
    if (shopGrid) {
      shopGrid.innerHTML = `<div class="empty-state">Unable to load artworks. Please verify your Firebase configuration.</div>`;
    }
  }
}

// ============================================================================
// Cart & Checkout Page Initialization
// ============================================================================

function initCartPage() {
  renderFirebaseNotice("firebaseNoticeCart");

  const itemsContainer = document.getElementById("cartItemsContainer");
  const clearCartBtn = document.getElementById("clearCartBtn");
  const summaryItemCount = document.getElementById("summaryItemCount");
  const summarySubtotal = document.getElementById("summarySubtotal");
  const summaryTotal = document.getElementById("summaryTotal");
  const proceedBtn = document.getElementById("proceedCheckoutBtn");
  const checkoutForm = document.getElementById("checkoutForm");
  const checkoutTotalBtn = document.getElementById("checkoutTotalBtn");
  const placeOrderBtn = document.getElementById("placeOrderBtn");

  const orderModal = document.getElementById("orderConfirmModal");
  const closeOrderModal = document.getElementById("closeOrderModal");

  if (closeOrderModal && orderModal) {
    closeOrderModal.addEventListener("click", () => {
      orderModal.classList.remove("open");
      orderModal.setAttribute("aria-hidden", "true");
    });
  }

  function renderCart() {
    const cart = getCart();
    const totalItems = cart.reduce((sum, item) => sum + item.quantity, 0);
    const totalAmount = cart.reduce((sum, item) => sum + Number(item.price) * item.quantity, 0);

    if (summaryItemCount) summaryItemCount.textContent = String(totalItems);
    if (summarySubtotal) summarySubtotal.textContent = formatPKR(totalAmount);
    if (summaryTotal) summaryTotal.textContent = formatPKR(totalAmount);
    if (checkoutTotalBtn) checkoutTotalBtn.textContent = formatPKR(totalAmount);

    if (proceedBtn) proceedBtn.disabled = cart.length === 0;
    if (clearCartBtn) clearCartBtn.style.display = cart.length === 0 ? "none" : "inline-flex";

    if (!itemsContainer) return;

    if (cart.length === 0) {
      if (checkoutForm) checkoutForm.style.display = "none";
      itemsContainer.innerHTML = `
        <div class="empty-state">
          <p style="margin-bottom: 16px;">Your shopping cart is currently empty.</p>
          <a href="shop.html" class="btn btn-gold">Explore Calligraphy Shop</a>
        </div>
      `;
      return;
    }

    itemsContainer.innerHTML = cart
      .map(
        (item) => `
      <div class="cart-item" data-id="${escapeHtml(item.id)}">
        <img class="cart-item-img" src="${escapeHtml(item.imageUrl || "")}" alt="${escapeHtml(item.name)}" />
        <div>
          <div class="product-category" style="margin-bottom: 2px;">${escapeHtml(item.category || "Calligraphy")}</div>
          <h3 style="font-family: var(--font-display); font-size: 1.05rem; color: var(--cream);">${escapeHtml(item.name)}</h3>
          <div style="color: var(--gold-light); font-weight: 600; font-size: 0.95rem;">${formatPKR(item.price)}</div>
          <div class="qty-control">
            <button type="button" class="js-qty-dec" aria-label="Decrease quantity">&minus;</button>
            <span>${item.quantity}</span>
            <button type="button" class="js-qty-inc" aria-label="Increase quantity">+</button>
          </div>
        </div>
        <div class="cart-item-actions" style="text-align: right;">
          <div style="font-weight: 700; color: var(--cream); margin-bottom: 10px;">
            ${formatPKR(Number(item.price) * item.quantity)}
          </div>
          <button type="button" class="btn btn-dark btn-sm js-remove-item" style="color: #ff8c82;">
            Remove
          </button>
        </div>
      </div>
    `
      )
      .join("");
  }

  if (itemsContainer) {
    itemsContainer.addEventListener("click", (e) => {
      const row = e.target.closest(".cart-item");
      if (!row) return;
      const id = row.dataset.id;
      const cart = getCart();
      const idx = cart.findIndex((i) => i.id === id);
      if (idx === -1) return;

      if (e.target.closest(".js-qty-inc")) {
        cart[idx].quantity += 1;
        saveCart(cart);
        renderCart();
      } else if (e.target.closest(".js-qty-dec")) {
        if (cart[idx].quantity > 1) {
          cart[idx].quantity -= 1;
        } else {
          cart.splice(idx, 1);
        }
        saveCart(cart);
        renderCart();
      } else if (e.target.closest(".js-remove-item")) {
        cart.splice(idx, 1);
        saveCart(cart);
        renderCart();
        showToast("Item removed from cart.");
      }
    });
  }

  if (clearCartBtn) {
    clearCartBtn.addEventListener("click", () => {
      saveCart([]);
      renderCart();
      showToast("Cart cleared.");
    });
  }

  if (proceedBtn && checkoutForm) {
    proceedBtn.addEventListener("click", () => {
      checkoutForm.style.display = "block";
      proceedBtn.style.display = "none";
      checkoutForm.scrollIntoView({ behavior: "smooth", block: "nearest" });
    });
  }

  if (checkoutForm) {
    checkoutForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const cart = getCart();
      if (cart.length === 0) {
        showToast("Your cart is empty.");
        return;
      }

      if (!isFirebaseConfigured()) {
        showToast("Firebase is not configured yet. Please update firebase-config.js.");
        return;
      }

      const customerName = document.getElementById("customerName").value.trim();
      const phone = document.getElementById("customerPhone").value.trim();
      const whatsapp = document.getElementById("customerWhatsapp").value.trim();
      const city = document.getElementById("customerCity").value.trim();
      const address = document.getElementById("customerAddress").value.trim();
      const notes = document.getElementById("orderNotes").value.trim();
      const paymentMethod =
        document.querySelector('input[name="paymentMethod"]:checked')?.value || "Cash on Delivery";

      const totalAmount = cart.reduce((sum, item) => sum + Number(item.price) * item.quantity, 0);
      const orderNumber = `NC-${Date.now().toString().slice(-6)}`;

      const orderPayload = {
        orderNumber,
        customerName,
        phone,
        whatsapp,
        city,
        address,
        notes,
        paymentMethod,
        items: cart.map((item) => ({
          productId: item.id,
          name: item.name,
          price: Number(item.price),
          quantity: item.quantity,
          imageUrl: item.imageUrl || ""
        })),
        totalAmount,
        status: "Pending",
        createdAt: serverTimestamp()
      };

      try {
        placeOrderBtn.disabled = true;
        placeOrderBtn.textContent = "Submitting Order...";

        const docRef = await addDoc(collection(db, "orders"), orderPayload);

        // Build WhatsApp confirmation message
        const itemsSummary = cart
          .map((i) => `• ${i.name} x${i.quantity} (${formatPKR(i.price * i.quantity)})`)
          .join("\n");
        const waMessage =
          `Assalamu Alaikum! New Order at Noor Calligraphy\n` +
          `Order #: ${orderNumber}\n` +
          `Customer: ${customerName}\n` +
          `Phone: ${phone}\n` +
          `City: ${city}\n` +
          `Address: ${address}\n` +
          `Payment: ${paymentMethod}\n\n` +
          `Items:\n${itemsSummary}\n\n` +
          `Total: ${formatPKR(totalAmount)}`;

        const waLink = `https://wa.me/${STORE_WHATSAPP_NUMBER}?text=${encodeURIComponent(waMessage)}`;

        // Clear cart and reset UI
        saveCart([]);
        renderCart();
        checkoutForm.reset();

        if (orderModal) {
          document.getElementById("orderConfirmText").textContent =
            `Thank you, ${customerName}. Your order (${orderNumber}) has been received.`;
          document.getElementById("orderConfirmDetails").innerHTML = `
            <div><strong>Order Reference:</strong> ${escapeHtml(orderNumber)} (${escapeHtml(docRef.id.slice(0, 8))})</div>
            <div><strong>Payment Method:</strong> ${escapeHtml(paymentMethod)}</div>
            <div><strong>Delivery City:</strong> ${escapeHtml(city)}</div>
            <div><strong>Total Amount:</strong> ${formatPKR(totalAmount)}</div>
          `;
          document.getElementById("whatsappConfirmLink").href = waLink;
          orderModal.classList.add("open");
          orderModal.setAttribute("aria-hidden", "false");
        }
      } catch (error) {
        console.error("Order submission error:", error);
        showToast("Failed to place order. Please check your connection and Firestore rules.");
      } finally {
        placeOrderBtn.disabled = false;
        placeOrderBtn.innerHTML = `Place Order (<span id="checkoutTotalBtn">${formatPKR(totalAmount)}</span>)`;
      }
    });
  }

  renderCart();
}

// ============================================================================
// Bootstrap
// ============================================================================

document.addEventListener("DOMContentLoaded", () => {
  const yearEl = document.getElementById("currentYear");
  if (yearEl) yearEl.textContent = String(new Date().getFullYear());

  const mobileBtn = document.getElementById("mobileMenuBtn");
  const navLinks = document.getElementById("navLinks");
  if (mobileBtn && navLinks) {
    mobileBtn.addEventListener("click", () => {
      navLinks.classList.toggle("open");
    });
  }

  updateCartBadge();
  setupModalListeners();

  const page = document.body.dataset.page;
  if (page === "home") {
    initHomePage();
  } else if (page === "shop") {
    initShopPage();
  } else if (page === "cart") {
    initCartPage();
  }
});
