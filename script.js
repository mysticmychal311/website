/* SETTINGS ↓ */

const MAILCHIMP_URL = "";       // Mailchimp → Audience → Signup forms → Embedded forms → the URL in <form action="...">
const HERO_SECONDS = 9;         // how long each homepage header photo stays up


/* RUNS WHEN EVERY PAGE LOADS ↓ */

document.addEventListener("DOMContentLoaded", function () {
    document.querySelector(".footer__year").textContent = new Date().getFullYear();
    startHeroPhotos();
});


/* MOBILE MENU ↓ */

function openMenu() {
    document.body.classList.add("menu--open");
}

function closeMenu() {
    document.body.classList.remove("menu--open");
}


/* HOME: PHOTO GALLERY ↓ */

function showPhoto(thumb) {
    document.querySelector(".gallery__main").src = thumb.querySelector("img").src.split("?")[0];
    document.querySelector(".gallery__thumb--active").classList.remove("gallery__thumb--active");
    thumb.classList.add("gallery__thumb--active");
}


/* HOME: HEADER PHOTOS (fade to the next one every few seconds) ↓ */

function startHeroPhotos() {
    if (document.querySelectorAll(".hero__photo").length < 2) return;
    setInterval(nextHeroPhoto, HERO_SECONDS * 1000);
}

function nextHeroPhoto() {
    const photos = document.querySelectorAll(".hero__photo");
    const now = [...photos].indexOf(document.querySelector(".hero__photo--active"));
    photos[now].classList.remove("hero__photo--active");
    photos[(now + 1) % photos.length].classList.add("hero__photo--active");
}


/* SIGN-UP FORMS (sends to the Mailchimp email list) ↓ */

function subscribe(event) {
    event.preventDefault();
    const form = event.target;
    const status = form.querySelector(".form__status");
    if (!form.checkValidity()) return showStatus(status, "Please fill in the required fields with a valid email address.", "error");
    if (!MAILCHIMP_URL) return showStatus(status, "Sign-ups aren't connected yet — please check back soon!", "error");

    const data = new FormData(form);
    if (data.get("BIRTHDAY")) data.set("BIRTHDAY", data.get("BIRTHDAY").slice(5).replace("-", "/")); // 2010-05-17 → 05/17
    showStatus(status, "Sending…", "");

    // Mailchimp replies by calling the function named in "c="
    const script = document.createElement("script");
    window.mailchimpReply = function (reply) {
        script.remove();
        if (reply.result === "success") {
            showStatus(status, "Thank you, " + data.get("FNAME") + "! Check your inbox to confirm your subscription.", "success");
            form.reset();
        } else {
            showStatus(status, reply.msg.replace(/<[^>]*>/g, "").replace(/^\d+ - /, ""), "error");
        }
    };
    script.onerror = function () {
        showStatus(status, "We couldn't reach the mailing list. Please try again later.", "error");
    };
    script.src = MAILCHIMP_URL.replace("/post?", "/post-json?") + "&" + new URLSearchParams(data) + "&c=mailchimpReply";
    document.body.appendChild(script);
}

function showStatus(status, message, type) {
    status.textContent = message;
    status.className = "form__status form__status--" + type;
}
