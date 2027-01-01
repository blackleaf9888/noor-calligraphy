# Noor Calligraphy — Firebase & Local Server Setup Guide

Follow these steps to connect **Noor Calligraphy** to your Firebase backend and run it locally.

---

## 1. Create a Firebase Project
1. Go to the [Firebase Console](https://console.firebase.google.com/) and click **Add project**.
2. Enter a project name (e.g., `noor-calligraphy`) and complete the wizard.
3. In the left sidebar, click **Project Overview → Web icon (`</>`)** to register a web app.
4. Copy the `firebaseConfig` object shown on screen.
5. Open `firebase-config.js` in this folder and replace the placeholder values inside `firebaseConfig` with your copied credentials.
6. Also update `STORE_WHATSAPP_NUMBER` in `firebase-config.js` with your store's WhatsApp number (international format without `+`, e.g. `923001234567`).

---

## 2. Enable Firebase Authentication (Admin Login)
1. In Firebase Console, go to **Build → Authentication → Get started**.
2. Under **Sign-in method**, enable **Email/Password** and click **Save**.
3. Go to the **Users** tab and click **Add user** to create your admin account (email & password).
4. **Copy the User UID** of the newly created admin user.

---

## 3. Enable Cloud Firestore & Set Security Rules
1. Go to **Build → Firestore Database → Create database**.
2. Choose **Start in production mode** and select your preferred region.
3. Once created, create an `admins` collection to authorize your admin user:
   - Click **Start collection** → Collection ID: `admins`
   - Document ID: **paste the Admin User UID** you copied in Step 2.
   - Add a field: `role` (string) = `"admin"`, `email` (string) = your admin email.
   - Click **Save**.
4. Open the **Rules** tab in Firestore, paste the contents of `firestore.rules` from this project, and click **Publish**.

---

## 4. Enable Firebase Storage & Set Security Rules
1. Go to **Build → Storage → Get started**.
2. Complete the setup wizard.
3. Open the **Rules** tab in Storage, paste the contents of `storage.rules` from this project, and click **Publish**.

---

## 5. Run the Website Locally
Because the site uses standard ES Modules (`<script type="module">`), open it through a local development server (not `file://`):

- **Using Python (built-in on most systems):**
  ```bash
  python -m http.server 8000
  ```
  Then open `http://localhost:8000/index.html` in your browser.

- **Using VS Code:**
  Install the **Live Server** extension, right-click `index.html`, and select **Open with Live Server**.

---

## 6. Access the Admin Dashboard
1. Open `http://localhost:8000/admin.html` (or click **Admin** in the website footer).
2. Sign in with the email and password you created in Step 2.
3. Upload calligraphy artworks, mark featured items, manage stock status, and track customer orders in real time!
