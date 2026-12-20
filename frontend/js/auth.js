import { api, session } from "./api.js";

export function requireSession() {
  if (!session.get()) {
    location.replace("login.html");
    return false;
  }

  document.querySelector("[data-logout]").addEventListener("click", () => {
    session.clear();
    location.replace("login.html");
  });
  return true;
}

const form = document.querySelector("#auth-form");
if (form) setUpLogin(form);

function setUpLogin(form) {
  if (session.get()) {
    location.replace("index.html");
    return;
  }

  const title = document.querySelector("#auth-title");
  const toggle = document.querySelector("#auth-toggle");
  const submit = document.querySelector("#auth-submit");
  const errorBox = document.querySelector("#auth-error");
  const password = form.elements.password;
  let registering = false;

  function setRegistering(value) {
    registering = value;
    title.textContent = registering ? "Tạo tài khoản" : "Đăng nhập";
    submit.textContent = registering ? "Đăng ký" : "Đăng nhập";
    toggle.textContent = registering ? "Quay lại đăng nhập" : "Tạo tài khoản";
    password.minLength = registering ? 8 : 1;
    password.autocomplete = registering ? "new-password" : "current-password";
    errorBox.hidden = true;
  }

  toggle.addEventListener("click", () => setRegistering(!registering));

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    errorBox.hidden = true;
    submit.disabled = true;
    toggle.disabled = true;
    const credentials = Object.fromEntries(new FormData(form));
    const request = { method: "POST", body: credentials, authenticated: false };
    try {
      if (registering) {
        await api("/auth/register", request);
        setRegistering(false);
      }
      const token = await api("/auth/login", request);
      session.set(token.access_token);
      location.replace("index.html");
    } catch (error) {
      errorBox.textContent = error.message;
      errorBox.hidden = false;
    } finally {
      submit.disabled = false;
      toggle.disabled = false;
    }
  });
}
