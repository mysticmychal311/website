// ==========================================================================
// Happy Birthday Circle — shared behavior
// Runs on every page. Each function checks whether its part of the page
// exists first, so it's safe to load this one file everywhere.
// ==========================================================================

// --------------------------------------------------------------------------
// SETTINGS — the only things you should need to edit
// --------------------------------------------------------------------------

// 1) EMAIL LIST
// Paste the "action" URL from your Mailchimp embedded signup form here.
// (Mailchimp → Audience → Signup forms → Embedded forms → copy the URL
//  inside  <form action="...">  It looks like:
//  https://happybirthdaycircle.us21.list-manage.com/subscribe/post?u=abc123&id=def456 )
// Until this is filled in, the forms will say sign-ups aren't connected yet.
const MAILCHIMP_FORM_URL = "";

// 2) SOCIAL LINKS
const SOCIAL = {
  instagram: "https://www.instagram.com/happybirthdaycircle/",
  facebook: "https://www.facebook.com/happybirthdaypark",
};

// 3) POSTS FOR THE "FOLLOW ALONG" CAROUSEL (news.html)
// Add the link to any public Instagram or Facebook post / reel.
// Newest first. Copy a post's link from the "..." menu → "Copy link".
const SOCIAL_POSTS = [
  // "https://www.instagram.com/p/XXXXXXXXXXX/",
  "https://www.facebook.com/reel/2183627979084608",
];

// --------------------------------------------------------------------------

document.addEventListener("DOMContentLoaded", () => {
  setFooterYear();
  initMobileNav();
  initGallery();
  initSignupForms();
  initSocialCarousel();
});

// ---------- Footer year ----------
function setFooterYear() {
  const yearEl = document.getElementById("year");
  if (yearEl) yearEl.textContent = new Date().getFullYear();
}

// ---------- Mobile nav toggle ----------
function initMobileNav() {
  const toggle = document.getElementById("navToggle");
  const nav = document.getElementById("nav-link");
  if (!toggle || !nav) return;

  toggle.addEventListener("click", () => {
    const isOpen = nav.classList.toggle("is-open");
    toggle.setAttribute("aria-expanded", String(isOpen));
  });

  // Close the menu when a link is tapped (nice on mobile)
  nav.querySelectorAll("a").forEach((link) => {
    link.addEventListener("click", () => {
      nav.classList.remove("is-open");
      toggle.setAttribute("aria-expanded", "false");
    });
  });
}

// ---------- History photo gallery (index page) ----------
function initGallery() {
  const mainImg = document.getElementById("galleryMain");
  const thumbs = document.querySelectorAll(".history__thumb");
  if (!mainImg || !thumbs.length) return;

  thumbs.forEach((thumb) => {
    thumb.addEventListener("click", () => {
      const full = thumb.getAttribute("data-full");
      if (!full) return;
      mainImg.src = full;
      thumbs.forEach((t) => t.classList.remove("is-active"));
      thumb.classList.add("is-active");
    });
  });
}

// ==========================================================================
// EMAIL SIGN-UP FORMS
// Any <form data-signup> on any page is sent to the Mailchimp list.
// Inputs use Mailchimp's standard field names:
//   EMAIL, FNAME, LNAME, PHONE, BIRTHDAY (MM/DD)
// The status message goes in the element named by data-status="id".
// ==========================================================================
function initSignupForms() {
  document.querySelectorAll("form[data-signup]").forEach((form) => {
    const status = document.getElementById(form.dataset.status);

    form.addEventListener("submit", (event) => {
      event.preventDefault();

      // 1. Check the required fields
      const invalid = [...form.querySelectorAll("input[required]")].find(
        (input) => !input.value.trim() || !input.validity.valid
      );
      if (invalid) {
        setStatus(status, "Please fill in the required fields with a valid email address.", "error");
        invalid.focus();
        return;
      }

      if (!MAILCHIMP_FORM_URL) {
        setStatus(status, "Sign-ups aren't connected yet — please check back soon!", "error");
        console.warn("Add your Mailchimp form URL to MAILCHIMP_FORM_URL in script.js");
        return;
      }

      // 2. Collect the fields
      const data = new FormData(form);
      const birthday = form.querySelector('input[type="date"]');
      if (birthday && birthday.value) {
        // <input type="date"> gives 2024-05-17; Mailchimp birthdays want 05/17
        const [, mm, dd] = birthday.value.split("-");
        data.set("BIRTHDAY", `${mm}/${dd}`);
      }

      // 3. Send it to Mailchimp
      const button = form.querySelector('button[type="submit"]');
      button.disabled = true;
      setStatus(status, "Sending…", "");

      sendToMailchimp(data)
        .then((result) => {
          if (result.result === "success") {
            const first = (data.get("FNAME") || "").trim();
            setStatus(
              status,
              `Thank you${first ? ", " + first : ""}! Check your inbox to confirm your subscription.`,
              "success"
            );
            form.reset();
          } else {
            // Mailchimp's own message, e.g. "already subscribed". Strip its HTML.
            const msg = String(result.msg || "Something went wrong.").replace(/<[^>]*>/g, "").replace(/^\d+ - /, "");
            setStatus(status, msg, "error");
          }
        })
        .catch(() => setStatus(status, "We couldn't reach the mailing list. Please try again later.", "error"))
        .finally(() => (button.disabled = false));
    });
  });
}

function setStatus(el, message, type) {
  if (!el) return;
  el.textContent = message;
  el.dataset.state = type; // styled in CSS: [data-state="success"] / [data-state="error"]
}

// Mailchimp's embedded forms don't allow a normal fetch() from another
// website, but they do support "JSONP": we add a <script> tag whose URL
// carries the form data, and Mailchimp calls our function with the result.
function sendToMailchimp(formData) {
  return new Promise((resolve, reject) => {
    const callbackName = "mcCallback_" + Date.now();
    const url = new URL(MAILCHIMP_FORM_URL.replace("/post?", "/post-json?"));
    formData.forEach((value, key) => {
      if (value) url.searchParams.set(key, value);
    });
    url.searchParams.set("c", callbackName);

    const script = document.createElement("script");
    const timer = setTimeout(() => cleanup(reject), 10000);

    function cleanup(done, value) {
      clearTimeout(timer);
      delete window[callbackName];
      script.remove();
      done(value);
    }

    window[callbackName] = (response) => cleanup(resolve, response);
    script.onerror = () => cleanup(reject);
    script.src = url.toString();
    document.body.appendChild(script);
  });
}

// ==========================================================================
// SOCIAL CAROUSEL (news.html)
// Builds one slide per link in SOCIAL_POSTS, using Instagram's and
// Facebook's official embeds, plus a live Facebook page feed and a
// "follow us" card. Prev/next buttons scroll one slide at a time.
// ==========================================================================
function initSocialCarousel() {
  const track = document.getElementById("socialTrack");
  if (!track) return;

  const slides = [];

  // Live Facebook page feed: always shows the page's latest posts
  slides.push(
    facebookFrame(
      "https://www.facebook.com/plugins/page.php?href=" +
        encodeURIComponent(SOCIAL.facebook) +
        "&tabs=timeline&width=340&height=500&small_header=true&adapt_container_width=true&hide_cover=false&show_facepile=false",
      "Latest posts from the Happy Birthday Circle Facebook page"
    )
  );

  let hasInstagram = false;
  SOCIAL_POSTS.forEach((link) => {
    if (link.includes("instagram.com")) {
      hasInstagram = true;
      slides.push(
        `<blockquote class="instagram-media" data-instgrm-permalink="${link}" data-instgrm-version="14">
           <a href="${link}" target="_blank" rel="noopener">View this post on Instagram</a>
         </blockquote>`
      );
    } else if (link.includes("facebook.com")) {
      const isVideo = /\/(reel|videos|watch)/.test(link);
      const plugin = isVideo ? "video.php" : "post.php";
      slides.push(
        facebookFrame(
          `https://www.facebook.com/plugins/${plugin}?href=${encodeURIComponent(link)}&show_text=true&width=340`,
          "Facebook post from the Happy Birthday Circle"
        )
      );
    }
  });

  // Last slide: follow us
  slides.push(
    `<div class="social-follow-card">
       <p class="eyebrow">Stay in the loop</p>
       <h3>Follow the Circle</h3>
       <p>See more photos, events and birthday celebrations on our socials.</p>
       <a class="btn btn--accent" href="${SOCIAL.instagram}" target="_blank" rel="noopener">Instagram</a>
       <a class="btn btn--small" href="${SOCIAL.facebook}" target="_blank" rel="noopener">Facebook</a>
     </div>`
  );

  track.innerHTML = slides.map((html) => `<li class="social-slide">${html}</li>`).join("");

  // Instagram's script turns the <blockquote>s into real posts
  if (hasInstagram) {
    const s = document.createElement("script");
    s.async = true;
    s.src = "https://www.instagram.com/embed.js";
    document.body.appendChild(s);
  }

  // Prev / next buttons
  const step = () => track.querySelector(".social-slide").offsetWidth + 24;
  document.getElementById("socialPrev")?.addEventListener("click", () => track.scrollBy({ left: -step(), behavior: "smooth" }));
  document.getElementById("socialNext")?.addEventListener("click", () => track.scrollBy({ left: step(), behavior: "smooth" }));
}

function facebookFrame(src, title) {
  return `<iframe src="${src}" title="${title}" width="340" height="500" style="border:none;overflow:hidden"
            scrolling="no" frameborder="0" allowfullscreen loading="lazy"
            allow="autoplay; clipboard-write; encrypted-media; picture-in-picture; web-share"></iframe>`;
}
