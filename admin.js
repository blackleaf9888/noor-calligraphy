// ============================================================================
// Noor Calligraphy — Admin Dashboard Logic (Auth, Products, Storage, Orders)
// ============================================================================

import {
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";

import {
  collection,
  getDocs,
  addDoc,
  updateDoc,
  deleteDoc,
  doc,
  getDoc,
  query,
  orderBy,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

import {
  ref,
  uploadBytesResumable,
  getDownloadURL,
  deleteObject
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-storage.js";

import {
  auth,
  db,
  storage,
  PRODUCT_CATEGORIES,
  isFirebaseConfigured
} from "./firebase-config.js";

let adminProducts = [];
let adminOrders = [];

const ORDER_STATUSES = [
  "Pending",
  "Confirmed",
  "Processing",
  "Shipped",
  "Delivered",
  "Cancelled"
];

// ============================================================================
// Helpers
// ============================================================================

function formatPKR(amount) {
  return `PKR ${(Number(amount) || 0).toLocaleString("en-PK")}`;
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
  setTimeout(() => toast.remove(), 3200);
}

function switchTab(tabId) {
  document.querySelectorAll(".admin-tab-btn").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.tab === tabId);
  });
  document.querySelectorAll(".admin-tab-panel").forEach((panel) => {
    panel.classList.toggle("active", panel.id === tabId);
  });
}

// ============================================================================
// Authentication
// ============================================================================

const loginView = document.getElementById("adminLoginView");
const dashboardView = document.getElementById("adminDashboardView");
const loginForm = document.getElementById("adminLoginForm");
const loginError = document.getElementById("loginError");
const adminUserEmail = document.getElementById("adminUserEmail");
const logoutBtn = document.getElementById("logoutBtn");

if (!isFirebaseConfigured()) {
  const notice = document.getElementById("adminConfigNotice");
  if (notice) {
    notice.innerHTML = `
      <div class="config-banner">
        <strong>Setup Required:</strong> Update <code>firebase-config.js</code> with your Firebase project config first.
      </div>
    `;
  }
}

onAuthStateChanged(auth, async (user) => {
  if (!user) {
    loginView.style.display = "flex";
    dashboardView.style.display = "none";
    return;
  }

  // Verify user is in `admins` collection if rules require it
  try {
    const adminDoc = await getDoc(doc(db, "admins", user.uid));
    if (!adminDoc.exists()) {
      loginError.textContent = "Access denied: this account is not registered in the Firestore 'admins' collection.";
      loginError.style.display = "block";
      await signOut(auth);
      return;
    }
  } catch (err) {
    console.warn("Admin collection check:", err.message);
  }

  loginError.style.display = "none";
  loginView.style.display = "none";
  dashboardView.style.display = "flex";
  adminUserEmail.textContent = user.email || "Admin";

  await Promise.all([loadProducts(), loadOrders()]);
});

loginForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  loginError.style.display = "none";

  const email = document.getElementById("adminEmail").value.trim();
  const password = document.getElementById("adminPassword").value;
  const submitBtn = document.getElementById("loginSubmitBtn");

  try {
    submitBtn.disabled = true;
    submitBtn.textContent = "Signing In...";
    await signInWithEmailAndPassword(auth, email, password);
  } catch (error) {
    loginError.textContent = error.message || "Invalid email or password.";
    loginError.style.display = "block";
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = "Sign In to Dashboard";
  }
});

logoutBtn.addEventListener("click", async () => {
  await signOut(auth);
  showToast("Signed out.");
});

// ============================================================================
// Dashboard Tabs & Category Population
// ============================================================================

document.querySelectorAll(".admin-tab-btn").forEach((btn) => {
  btn.addEventListener("click", () => switchTab(btn.dataset.tab));
});

document.getElementById("goToAddProductBtn").addEventListener("click", () => {
  resetProductForm();
  switchTab("addProductTab");
});

const productCategorySelect = document.getElementById("productCategory");
PRODUCT_CATEGORIES.forEach((cat) => {
  const opt = document.createElement("option");
  opt.value = cat;
  opt.textContent = cat;
  productCategorySelect.appendChild(opt);
});

// ============================================================================
// Stats
// ============================================================================

function updateStats() {
  document.getElementById("statTotalProducts").textContent = String(adminProducts.length);
  document.getElementById("statFeaturedProducts").textContent = String(
    adminProducts.filter((p) => p.featured).length
  );
  document.getElementById("statSoldOutProducts").textContent = String(
    adminProducts.filter((p) => p.soldOut).length
  );
  document.getElementById("statTotalOrders").textContent = String(adminOrders.length);
  document.getElementById("statPendingOrders").textContent = String(
    adminOrders.filter((o) => o.status === "Pending").length
  );
}

// ============================================================================
// Products Management (CRUD + Storage Upload)
// ============================================================================

async function loadProducts() {
  const tbody = document.getElementById("adminProductsTbody");
  try {
    const q = query(collection(db, "products"), orderBy("createdAt", "desc"));
    const snap = await getDocs(q);
    adminProducts = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    renderProductsTable();
    updateStats();
  } catch (error) {
    console.error("Load products error:", error);
    tbody.innerHTML = `<tr><td colspan="6" style="color: #ff9c94; text-align: center; padding: 24px;">Failed to load products: ${escapeHtml(error.message)}</td></tr>`;
  }
}

function renderProductsTable() {
  const tbody = document.getElementById("adminProductsTbody");
  if (adminProducts.length === 0) {
    tbody.innerHTML = `<tr><td colspan="6" style="text-align: center; padding: 32px; color: var(--text-muted);">No artworks uploaded yet. Click "+ Upload New Artwork" to begin.</td></tr>`;
    return;
  }

  tbody.innerHTML = adminProducts
    .map(
      (p) => `
    <tr data-id="${escapeHtml(p.id)}">
      <td>
        <div class="admin-product-cell">
          <img class="admin-thumb" src="${escapeHtml(p.imageUrl || "")}" alt="${escapeHtml(p.name)}" />
          <div>
            <strong style="color: var(--cream); display: block;">${escapeHtml(p.name)}</strong>
            <span style="font-size: 0.78rem; color: var(--text-muted);">${escapeHtml((p.description || "").slice(0, 48))}${(p.description || "").length > 48 ? "..." : ""}</span>
          </div>
        </div>
      </td>
      <td>${escapeHtml(p.category || "")}</td>
      <td style="color: var(--gold-light); font-weight: 600;">${formatPKR(p.price)}</td>
      <td>
        <button type="button" class="toggle-btn ${p.featured ? "is-featured" : ""} js-toggle-featured">
          ${p.featured ? "Featured" : "Standard"}
        </button>
      </td>
      <td>
        <button type="button" class="toggle-btn ${p.soldOut ? "is-soldout" : "is-instock"} js-toggle-soldout">
          ${p.soldOut ? "Sold Out" : "In Stock"}
        </button>
      </td>
      <td>
        <div style="display: flex; gap: 8px;">
          <button type="button" class="btn btn-dark btn-sm js-edit-product">Edit</button>
          <button type="button" class="btn btn-dark btn-sm js-delete-product" style="color: #ff9c94;">Delete</button>
        </div>
      </td>
    </tr>
  `
    )
    .join("");
}

document.getElementById("adminProductsTbody").addEventListener("click", async (e) => {
  const row = e.target.closest("tr");
  if (!row) return;
  const id = row.dataset.id;
  const product = adminProducts.find((p) => p.id === id);
  if (!product) return;

  if (e.target.closest(".js-toggle-featured")) {
    await updateDoc(doc(db, "products", id), {
      featured: !product.featured,
      updatedAt: serverTimestamp()
    });
    showToast(`Updated Featured status for "${product.name}".`);
    await loadProducts();
  } else if (e.target.closest(".js-toggle-soldout")) {
    await updateDoc(doc(db, "products", id), {
      soldOut: !product.soldOut,
      updatedAt: serverTimestamp()
    });
    showToast(`Updated stock status for "${product.name}".`);
    await loadProducts();
  } else if (e.target.closest(".js-edit-product")) {
    populateProductFormForEdit(product);
    switchTab("addProductTab");
  } else if (e.target.closest(".js-delete-product")) {
    if (!confirm(`Delete "${product.name}" permanently?`)) return;
    try {
      await deleteDoc(doc(db, "products", id));
      if (product.imagePath) {
        await deleteObject(ref(storage, product.imagePath)).catch(() => {});
      }
      showToast(`Deleted "${product.name}".`);
      await loadProducts();
    } catch (err) {
      showToast("Delete failed: " + err.message);
    }
  }
});

// Image File Preview
const imageFileInput = document.getElementById("productImageFile");
const imagePreview = document.getElementById("imagePreview");
const uploadPlaceholder = document.getElementById("uploadPlaceholder");

imageFileInput.addEventListener("change", () => {
  const file = imageFileInput.files?.[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = (ev) => {
    imagePreview.src = ev.target.result;
    imagePreview.style.display = "block";
    uploadPlaceholder.style.display = "none";
  };
  reader.readAsDataURL(file);
});

function populateProductFormForEdit(product) {
  document.getElementById("productFormTitle").textContent = `Edit: ${product.name}`;
  document.getElementById("addEditTabBtn").textContent = "Edit Artwork";
  document.getElementById("cancelEditBtn").style.display = "inline-flex";
  document.getElementById("editProductId").value = product.id;
  document.getElementById("existingImageUrl").value = product.imageUrl || "";
  document.getElementById("existingImagePath").value = product.imagePath || "";
  document.getElementById("productName").value = product.name || "";
  document.getElementById("productCategory").value = product.category || PRODUCT_CATEGORIES[0];
  document.getElementById("productPrice").value = product.price || "";
  document.getElementById("productDescription").value = product.description || "";
  document.getElementById("productFeatured").checked = Boolean(product.featured);
  document.getElementById("productSoldOut").checked = Boolean(product.soldOut);
  document.getElementById("imageReqMark").textContent = "(Optional when editing)";
  document.getElementById("saveProductBtn").textContent = "Update Artwork";

  if (product.imageUrl) {
    imagePreview.src = product.imageUrl;
    imagePreview.style.display = "block";
    uploadPlaceholder.style.display = "none";
  }
}

function resetProductForm() {
  document.getElementById("productForm").reset();
  document.getElementById("productFormTitle").textContent = "Add New Calligraphy Artwork";
  document.getElementById("addEditTabBtn").textContent = "+ Add New Artwork";
  document.getElementById("cancelEditBtn").style.display = "none";
  document.getElementById("editProductId").value = "";
  document.getElementById("existingImageUrl").value = "";
  document.getElementById("existingImagePath").value = "";
  document.getElementById("imageReqMark").textContent = "*";
  document.getElementById("saveProductBtn").textContent = "Save & Publish Artwork";
  document.getElementById("uploadProgressWrap").style.display = "none";
  document.getElementById("uploadProgressBar").style.width = "0%";
  document.getElementById("uploadStatusText").textContent = "";
  imagePreview.style.display = "none";
  imagePreview.src = "";
  uploadPlaceholder.style.display = "block";
}

document.getElementById("cancelEditBtn").addEventListener("click", () => {
  resetProductForm();
  switchTab("productsTab");
});

function uploadImageToStorage(file) {
  return new Promise((resolve, reject) => {
    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
    const storagePath = `products/${Date.now()}_${safeName}`;
    const storageRef = ref(storage, storagePath);
    const task = uploadBytesResumable(storageRef, file);

    const progressWrap = document.getElementById("uploadProgressWrap");
    const progressBar = document.getElementById("uploadProgressBar");
    const statusText = document.getElementById("uploadStatusText");

    progressWrap.style.display = "block";

    task.on(
      "state_changed",
      (snapshot) => {
        const pct = Math.round((snapshot.bytesTransferred / snapshot.totalBytes) * 100);
        progressBar.style.width = `${pct}%`;
        statusText.textContent = `Uploading image: ${pct}%`;
      },
      (error) => reject(error),
      async () => {
        const url = await getDownloadURL(task.snapshot.ref);
        resolve({ url, path: storagePath });
      }
    );
  });
}

document.getElementById("productForm").addEventListener("submit", async (e) => {
  e.preventDefault();

  const editId = document.getElementById("editProductId").value;
  const name = document.getElementById("productName").value.trim();
  const category = document.getElementById("productCategory").value;
  const price = Number(document.getElementById("productPrice").value);
  const description = document.getElementById("productDescription").value.trim();
  const featured = document.getElementById("productFeatured").checked;
  const soldOut = document.getElementById("productSoldOut").checked;
  const file = imageFileInput.files?.[0];
  const saveBtn = document.getElementById("saveProductBtn");

  if (!editId && !file) {
    showToast("Please select an artwork image to upload.");
    return;
  }

  try {
    saveBtn.disabled = true;
    saveBtn.textContent = "Saving...";

    let imageUrl = document.getElementById("existingImageUrl").value;
    let imagePath = document.getElementById("existingImagePath").value;

    if (file) {
      const uploaded = await uploadImageToStorage(file);
      // Clean up old image if replacing
      if (editId && imagePath) {
        await deleteObject(ref(storage, imagePath)).catch(() => {});
      }
      imageUrl = uploaded.url;
      imagePath = uploaded.path;
    }

    const payload = {
      name,
      category,
      price,
      description,
      featured,
      soldOut,
      imageUrl,
      imagePath,
      updatedAt: serverTimestamp()
    };

    if (editId) {
      await updateDoc(doc(db, "products", editId), payload);
      showToast(`Updated "${name}" successfully.`);
    } else {
      payload.createdAt = serverTimestamp();
      await addDoc(collection(db, "products"), payload);
      showToast(`Published "${name}" to the store!`);
    }

    resetProductForm();
    await loadProducts();
    switchTab("productsTab");
  } catch (error) {
    console.error("Save product error:", error);
    showToast("Error saving product: " + error.message);
  } finally {
    saveBtn.disabled = false;
    saveBtn.textContent = editId ? "Update Artwork" : "Save & Publish Artwork";
  }
});

// ============================================================================
// Customer Orders Management
// ============================================================================

async function loadOrders() {
  const container = document.getElementById("adminOrdersList");
  try {
    const q = query(collection(db, "orders"), orderBy("createdAt", "desc"));
    const snap = await getDocs(q);
    adminOrders = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    renderOrders();
    updateStats();
  } catch (error) {
    console.error("Load orders error:", error);
    container.innerHTML = `<div class="empty-state" style="color: #ff9c94;">Failed to load orders: ${escapeHtml(error.message)}</div>`;
  }
}

function renderOrders() {
  const container = document.getElementById("adminOrdersList");
  const filterVal = document.getElementById("orderStatusFilter").value;

  const filtered =
    filterVal === "all"
      ? adminOrders
      : adminOrders.filter((o) => o.status === filterVal);

  if (filtered.length === 0) {
    container.innerHTML = `<div class="empty-state">No customer orders found for this filter.</div>`;
    return;
  }

  container.innerHTML = filtered
    .map((order) => {
      const dateStr = order.createdAt?.toDate
        ? order.createdAt.toDate().toLocaleString("en-PK")
        : "Just now";
      const itemsHtml = (order.items || [])
        .map(
          (i) =>
            `<div>&bull; ${escapeHtml(i.name)} &times; ${i.quantity} &mdash; <strong>${formatPKR(i.price * i.quantity)}</strong></div>`
        )
        .join("");

      const statusOptions = ORDER_STATUSES.map(
        (st) => `<option value="${st}" ${order.status === st ? "selected" : ""}>${st}</option>`
      ).join("");

      return `
        <article class="order-card" data-id="${escapeHtml(order.id)}">
          <div class="order-card-top">
            <div>
              <strong style="font-family: var(--font-display); color: var(--gold-light); font-size: 1.1rem;">
                ${escapeHtml(order.orderNumber || order.id.slice(0, 8))}
              </strong>
              <span style="color: var(--text-muted); font-size: 0.82rem; margin-left: 10px;">${escapeHtml(dateStr)}</span>
            </div>
            <div style="display: flex; align-items: center; gap: 10px;">
              <span style="font-weight: 700; color: var(--cream);">${formatPKR(order.totalAmount)}</span>
              <select class="form-control js-order-status" style="width: auto; padding: 6px 10px; font-size: 0.85rem;">
                ${statusOptions}
              </select>
            </div>
          </div>

          <div class="order-meta-grid">
            <div><strong style="color: var(--gold);">Customer:</strong> ${escapeHtml(order.customerName)}</div>
            <div><strong style="color: var(--gold);">Phone:</strong> ${escapeHtml(order.phone)}</div>
            <div><strong style="color: var(--gold);">WhatsApp:</strong> ${escapeHtml(order.whatsapp)}</div>
            <div><strong style="color: var(--gold);">City:</strong> ${escapeHtml(order.city)}</div>
            <div><strong style="color: var(--gold);">Payment:</strong> ${escapeHtml(order.paymentMethod)}</div>
          </div>

          <p style="font-size: 0.88rem; color: var(--cream-soft); margin-bottom: 12px;">
            <strong style="color: var(--gold);">Address:</strong> ${escapeHtml(order.address)}
            ${order.notes ? `<br><strong style="color: var(--gold);">Notes:</strong> ${escapeHtml(order.notes)}` : ""}
          </p>

          <div class="order-items-box">
            <strong style="color: var(--gold); display: block; margin-bottom: 6px;">Ordered Artworks:</strong>
            ${itemsHtml}
          </div>
        </article>
      `;
    })
    .join("");
}

document.getElementById("orderStatusFilter").addEventListener("change", renderOrders);

document.getElementById("adminOrdersList").addEventListener("change", async (e) => {
  const select = e.target.closest(".js-order-status");
  if (!select) return;
  const card = select.closest(".order-card");
  const orderId = card?.dataset.id;
  if (!orderId) return;

  try {
    await updateDoc(doc(db, "orders", orderId), {
      status: select.value,
      updatedAt: serverTimestamp()
    });
    const order = adminOrders.find((o) => o.id === orderId);
    if (order) order.status = select.value;
    updateStats();
    showToast(`Order status updated to "${select.value}".`);
  } catch (err) {
    showToast("Failed to update order status: " + err.message);
  }
});
